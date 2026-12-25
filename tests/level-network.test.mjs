import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/storefront.js', import.meta.url), 'utf8');
const functions = ['resolveSalesHierarchy', 'checkGamificationStatus'].map(name =>
    source.match(new RegExp('async function ' + name + '\\([^]*?\\n}'))[0]);
const start = source.match(/if \(!localDisplay && typeof checkGamificationStatus[^]*?\n        }/)[0];

for (const sub of [false, true]) {
    test('Fallo de red al consultar el nivel de ' + (sub ? 'subgestor' : 'gestor'), async () => {
        const name = 'Demo';
        const window = {gestorName:name, currentGestorLevel:1, currentUserData:{id:'demo', nombre:name},
            PTHSecureData:{token:()=>'demo', cacheSuffix:()=>':demo'}};
        const tables = [];
        let welcomes = 0, warnings = 0;
        const supabaseClient = {from(table) {
            tables.push(table);
            return {select(){return this;}, eq(){return this;}, maybeSingle(){
                if (sub && tables.length === 1) return {data:{nombre:name, parent_id:'principal'}};
                return {error:{code:'NETWORK_ERROR', message:'Sin conexión'}};
            }};
        }};
        vm.runInNewContext([...functions, start].join('\n'), {
            window, name, localDisplay:false, salesHierarchyCache:new Map(), supabaseClient,
            showAgentWelcomeModal(){welcomes++;}, console:{warn(){warnings++;}}
        });
        await new Promise(resolve => setImmediate(resolve));
        assert.equal(welcomes, 1);
        assert.equal(warnings, 1);
        assert.equal(window.currentGestorLevel, 1);
        assert.deepEqual(tables, sub ? ['gestores','gestores'] : ['gestores']);
    });
}
