# Test-only helper for trusted, checked-in smoke programs; never a web endpoint.
import json, sys, tempfile, subprocess, resource, os, signal, time
request = json.load(sys.stdin)
with tempfile.TemporaryDirectory(dir='/tmp') as directory:
    source = directory + ('/main.c' if request['language'] == 'c' else '/main.cpp')
    binary = directory + '/program'
    with open(source, 'w') as handle: handle.write(request['source'])
    compile_result = subprocess.run(['gcc' if request['language']=='c' else 'g++', '-std=c17' if request['language']=='c' else '-std=c++17', '-Wall', '-Wextra', source, '-o', binary], capture_output=True, timeout=12, env={'PATH':'/usr/bin:/bin','LANG':'C'})
    if compile_result.returncode:
        print(json.dumps({'stdout':'','stderr':'','compilerOutput':compile_result.stderr.decode(errors='replace'),'exitCode':None,'verdict':'Compilation Error'}))
        sys.exit(0)
    def limits():
        resource.setrlimit(resource.RLIMIT_CPU,(2,2))
        resource.setrlimit(resource.RLIMIT_AS,(128*1024*1024,128*1024*1024))
        resource.setrlimit(resource.RLIMIT_FSIZE,(62*1024,62*1024))
        resource.setrlimit(resource.RLIMIT_CORE,(0,0))
    start=time.monotonic()
    with open(directory+'/stdout','w+b') as out, open(directory+'/stderr','w+b') as err:
        process=subprocess.Popen([binary],stdin=subprocess.PIPE,stdout=out,stderr=err,preexec_fn=limits,cwd=directory,env={'PATH':'/usr/bin:/bin','LANG':'C'})
        verdict=None
        try: process.communicate(request.get('stdin','').encode(), timeout=3)
        except subprocess.TimeoutExpired:
            process.kill();process.communicate();verdict='Time Limit Exceeded'
        if not verdict and process.returncode == -signal.SIGXFSZ: verdict='Output Limit Exceeded'
        if not verdict and process.returncode == -signal.SIGKILL and time.monotonic()-start>=1.8: verdict='Time Limit Exceeded'
        if not verdict and process.returncode: verdict='Runtime Error'
        out.seek(0);err.seek(0)
        result={'stdout':out.read(64000).decode(errors='replace'),'stderr':err.read(64000).decode(errors='replace'),'compilerOutput':compile_result.stderr.decode(errors='replace'),'exitCode':process.returncode,'runtimeMs':round((time.monotonic()-start)*1000)}
        if verdict:result['verdict']=verdict
        print(json.dumps(result))
