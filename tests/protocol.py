import json,subprocess,sys,urllib.request,urllib.error,base64,pathlib
binary=sys.argv[1]
p=subprocess.Popen([binary,'mcp'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
def rpc(i,method,**params):
 p.stdin.write(json.dumps(dict(jsonrpc="2.0",id=i,method=method,params=params))+'\n')
 p.stdin.flush()
 r=json.loads(p.stdout.readline())
 assert r['id']==i,r
 return r
try:
 assert rpc(1,'initialize')['result']['serverInfo']['name']=='tilekin-studio'
 assert len(rpc(2,'tools/list')['result']['tools'])==10
 def call(name,**args):return rpc(3,'tools/call',name=name,arguments=args)['result']
 assert json.loads(call('catalog')['content'][0]['text'])['project']['size']==16
 project=json.loads(call('propose',prompt='dark snow, 5 frames at 9 fps')['content'][0]['text'])
 assert (project['preset'],project['frames'],project['fps'])==(1,5,9)
 assert call('validate',project={'schema':8}).get('isError')
 assert base64.b64decode(call('preview',project=project)['content'][0]['data']).startswith(b'\x89PNG')
 assert rpc(4,'invalid')['error']['code']==-32601
 print('MCP passed')
finally:p.stdin.close();p.wait(timeout=5)
p=subprocess.Popen([binary,'serve'],stderr=subprocess.PIPE,text=True)
try:
 url=p.stderr.readline().strip();token=p.stderr.readline().strip()
 assert url.startswith('http://127.0.0.1:')
 def post(op,status=200,body=b'{}',headers={}):
  r=urllib.request.Request(url+'/v1/'+op,body,headers={'Authorization':token,**headers})
  try:
   with urllib.request.urlopen(r,timeout=10) as response:assert status==response.status;return json.load(response)
  except urllib.error.HTTPError as e:assert e.code==status,(e.code,status)
 post('catalog',403,headers={'Authorization':'bad'})
 post('catalog',403,headers={'Origin':'https://example.org'})
 post('catalog',403,headers={'Host':'example.org'})
 post('missing',400)
 post('preview',400,b'{')
 post('validate',413,b'a'*2000001)
 assert post('validate')['valid'] and post('preview')['image']
 assert len(post('catalog')['targets'])==11
 assert post('propose',body=b'{"prompt":"lava"}')['preset']==2
 print('REST passed')
finally:p.terminate();p.wait(timeout=5)
