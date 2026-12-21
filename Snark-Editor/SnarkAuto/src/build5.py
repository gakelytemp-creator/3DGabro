# npm i occt-import-js ; python3 build.py
import base64
d='node_modules/occt-import-js/dist/'
t=open('tpl5.html').read()
core=open('scanauto_core.js').read().replace('</script>','<\\/script>')
oj=open(d+'occt-import-js.js').read().replace('</script>','<\\/script>')
wb=base64.b64encode(open(d+'occt-import-js.wasm','rb').read()).decode()
open('SnarkAuto_06.html','w').write(t.replace('{{CORE}}',core).replace('{{OCCTJS}}',oj).replace('{{OCCTWASM}}',wb))
