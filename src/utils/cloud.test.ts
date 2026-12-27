import {afterEach,it,expect,vi} from 'vitest';
import {api} from './cloud';
afterEach(()=>vi.unstubAllGlobals());
it('rejects a stale revision rather than replacing progress',async()=>{
  const fetch=vi.fn().mockResolvedValue(new Response('{}',{status:409}));
  vi.stubGlobal('fetch',fetch);
  await expect(api({state:null,revision:1})).rejects.toThrow('已停止覆蓋');
  expect(fetch).toHaveBeenCalledTimes(1);
});
it('does not treat a sign-in page or malformed reply as empty progress',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('{}')));
  await expect(api()).rejects.toThrow('讀取失敗');
});
