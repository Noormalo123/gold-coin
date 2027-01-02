const http=require('http'),fs=require('fs'),path=require('path');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.svg':'image/svg+xml'};
const hidden=new Set(['server.js','package.json','package-lock.json']);
http.createServer((req,res)=>{
  let name=req.url.split('?')[0].slice(1)||'index.html';
  const type=types[path.extname(name)];
  if(name.includes('/')||name.startsWith('.')||hidden.has(name)||!type){res.writeHead(404);return res.end('Not found')}
  fs.readFile(path.join(__dirname,name),(err,data)=>{
    if(err){res.writeHead(404);return res.end('Not found')}
    if(name==='index.html'){const s=data.toString(),i=s.lastIndexOf('</body>');data=s.slice(0,i)+'<script src="./gold-admin.js"></script>'+s.slice(i)}
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(data);
  });
}).listen(process.env.PORT||3000,'0.0.0.0');
