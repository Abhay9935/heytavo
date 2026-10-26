/** Trusted fixtures only; never invoked by a web/API request. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cleanCompilerDiagnostic } from "../server/native/judge0";
import {
  parseCodeDiagnostics,
  suggestedCodeFix,
} from "../src/utils/codeDiagnostics";
const args = [
  "run",
  "--rm",
  "--network=none",
  "--memory=128m",
  "--memory-swap=128m",
  "--cpus=1",
  "--pids-limit=16",
  "--read-only",
  "--cap-drop=ALL",
  "--security-opt=no-new-privileges:true",
  "--tmpfs=/tmp:rw,exec,nosuid,size=67108864,mode=1777",
  "-i",
  "devmentor-native-smoke:local",
];
const tests = [
  {
    name: "Missing declaration semicolon source location",
    source:
      '#include <stdio.h>\n\nint main(void) {\n    int n\n    scanf("%d", &n);\n    printf("%d\\n", n);\n    return 0;\n}\n',
    stdin: "5\n",
    verdict: "Compilation Error",
  },
  {
    name: "Sum From One to N exact page",
    source:
      '#include <stdio.h>\nint main(void){long long n;if(scanf("%lld",&n)!=1)return 1;printf("%lld\\n",n*(n+1)/2);return 0;}',
    stdin: "5\n",
    output: "15\n",
  },
  {
    name: "Sum From One to N 64-bit upper boundary",
    source:
      '#include <stdio.h>\nint main(void){long long n;if(scanf("%lld",&n)!=1)return 1;printf("%lld\\n",n*(n+1)/2);return 0;}',
    stdin: "1000000\n",
    output: "500000500000\n",
  },
  {
    name: "Hello World",
    source:
      '#include <stdio.h>\nint main(void){printf("Hello World\\n");return 0;}',
    stdin: "",
    output: "Hello World\n",
  },
  {
    name: "Square stdin",
    source:
      '#include <stdio.h>\nint main(void){int n;if(scanf("%d",&n)!=1)return 1;printf("%d\\n",n*n);return 0;}',
    stdin: "5\n",
    output: "25\n",
  },
  {
    name: "Multiple scanf values",
    source:
      '#include <stdio.h>\nint main(void){int a,b;if(scanf("%d %d",&a,&b)!=2)return 1;printf("%d\\n",a+b);return 0;}',
    stdin: "5\n10\n",
    output: "15\n",
  },
  {
    name: "fgets and getchar",
    source:
      '#include <stdio.h>\nint main(void){char b[50];if(!fgets(b,sizeof b,stdin))return 1;printf("%s",b);int c=getchar();if(c!=EOF)printf("%c\\n",c);return 0;}',
    stdin: "hello world\n#",
    output: "hello world\n#\n",
  },
  {
    name: "Compiler diagnostic",
    source: '#include <stdio.h>\nint main(void){printf("Hello")\nreturn 0;}',
    stdin: "",
    verdict: "Compilation Error",
  },
  {
    name: "Infinite loop",
    source: "int main(void){while(1){}}",
    stdin: "",
    verdict: "Time Limit Exceeded",
  },
  {
    name: "Runtime signal",
    source: "#include <signal.h>\nint main(void){raise(SIGSEGV);return 0;}",
    stdin: "",
    verdict: "Runtime Error",
  },
  {
    name: "Output size limit",
    source:
      "#include <stdio.h>\nint main(void){for(int i=0;i<100000;i++)putchar(65);return 0;}",
    stdin: "",
    verdict: "Output Limit Exceeded",
  },
  {
    name: "C++ remains separate",
    language: "cpp",
    source:
      '#include <iostream>\n#include <vector>\nint main(){std::vector<int> v{1,2,3};int s=0;for(int x:v)s+=x;std::cout<<s<<"\\n";}',
    stdin: "",
    output: "6\n",
  },
  {
    name: "No host files, secrets or metadata network",
    source:
      '#include <stdio.h>\n#include <stdlib.h>\n#include <unistd.h>\n#include <sys/socket.h>\n#include <arpa/inet.h>\nint main(void){if(getuid()!=65534||access("/workspace/.env",F_OK)==0||getenv("FIREBASE_PROJECT_ID")||getenv("JUDGE0_AUTH_TOKEN")||getenv("GEMINI_API_KEY"))return 3;int fd=socket(AF_INET,SOCK_STREAM,0);struct sockaddr_in addr={0};addr.sin_family=AF_INET;addr.sin_port=htons(80);inet_pton(AF_INET,"169.254.169.254",&addr.sin_addr);if(fd>=0&&connect(fd,(struct sockaddr*)&addr,sizeof addr)==0)return 4;if(fd>=0)close(fd);puts("isolated");return 0;}',
    stdin: "",
    output: "isolated\n",
  },
];
for (const test of tests) {
  const result = JSON.parse(
    execFileSync("docker", args, {
      input: JSON.stringify({
        language: test.language || "c",
        source: test.source,
        stdin: test.stdin,
      }),
      encoding: "utf8",
      timeout: 30000,
      maxBuffer: 300000,
    }),
  );
  if (test.verdict) assert.equal(result.verdict, test.verdict, test.name);
  else {
    assert.equal(result.exitCode, 0, test.name);
    assert.equal(result.stdout, test.output, test.name);
  }
  if (test.verdict === "Compilation Error") {
    assert.match(result.compilerOutput, /expected|error:/);
    assert.ok(result.compilerOutput.includes("main.c:"));
    assert.ok(!result.compilerOutput.includes("main.cpp:"));
    assert.ok(
      !cleanCompilerDiagnostic(result.compilerOutput).includes("/tmp/"),
    );
    const diagnostic = parseCodeDiagnostics(result.compilerOutput).find((d) =>
      d.message.includes("expected"),
    )!;
    assert.ok(diagnostic.line);
    assert.ok(diagnostic.column);
    if (test.name === "Missing declaration semicolon source location") {
      assert.equal(diagnostic.line, 5, "keep the compiler-reported line");
      const fix = suggestedCodeFix(diagnostic, test.source, "c");
      assert.equal(fix?.line, 4, "suggest the preceding statement separately");
      assert.equal(fix?.replacement, "    int n;");
    }
  }
  assert.ok(result.stdout.length <= 64000);
  console.log(`Passed isolated compiler fixture: ${test.name}`);
}
console.log(
  "Real GCC/G++ Docker checks passed. This verifies trusted test programs under explicit container limits, not a hosted Judge0 deployment or live Firebase-authenticated execution.",
);
