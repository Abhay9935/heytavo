// Only the fixed, reviewed starter is embedded. User input and project files
// never become markup or script. Each call gets a single-use reply port.
export function inboxDocument(html: string, css: string, client: string) {
  const bridge = `
  const fetch = (path, init) => new Promise((resolve,reject)=>{
    const channel = new MessageChannel();
    const timer = setTimeout(()=>{
      channel.port1.close();
      reject(new Error("Workspace timed out. Reconnect staging."));
    },20000);
    channel.port1.onmessage = ({data})=>{
      clearTimeout(timer);
      channel.port1.close();
      resolve(Response.json(data.data,{status:data.status}));
    };
    parent.postMessage({path,body:init?.body ? JSON.parse(init.body) : undefined},'*',[channel.port2]);
  });`;
  return html
    .replace('<link rel="stylesheet" href="style.css" />', () => '<style>' + css + '</style>')
    .replace(
      '<script type="module" src="app.js"></script>',
      () =>
        '<script type="module">' +
        bridge +
        client.replace(
          "parent.postMessage('studio-locked', location.origin)",
          "parent.postMessage('studio-locked', '*')",
        ) +
        '</script>',
    );
}
