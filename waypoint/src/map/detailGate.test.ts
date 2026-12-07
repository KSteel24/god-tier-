import {describe,it,expect,vi} from 'vitest';
import {createDetailGate} from './detailGate';
describe('Detail-Schranke',()=>{
 it('startet in world',()=>{expect(createDetailGate(async()=>true).state).toBe('world')});
 it('Bestätigen führt zu detail',async()=>{const g=createDetailGate(async()=>true);expect(await g.request()).toBe('detail');expect(g.state).toBe('detail')});
 it('Ablehnen bleibt in world',async()=>{expect(await createDetailGate(async()=>false).request()).toBe('world')});
 it('Fehler im Dialog führt zurück zu world',async()=>{const g=createDetailGate(async()=>{throw new Error('x')});expect(await g.request()).toBe('world');expect(g.state).toBe('world')});
 it('zweiter Aufruf während asking öffnet keinen zweiten Dialog',async()=>{const c=vi.fn(()=>new Promise<boolean>((r)=>setTimeout(()=>r(true),10)));const g=createDetailGate(c);const a=g.request();expect(await g.request()).toBe('asking');await a;expect(c).toHaveBeenCalledTimes(1)});
 it('in detail wird nicht erneut gefragt',async()=>{const c=vi.fn(async()=>true);const g=createDetailGate(c);await g.request();await g.request();expect(c).toHaveBeenCalledTimes(1)});
 it('nach Ablehnen darf erneut gefragt werden',async()=>{const c=vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);const g=createDetailGate(c);await g.request();expect(await g.request()).toBe('detail')});
});
