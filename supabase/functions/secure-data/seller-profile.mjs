import {actorKind} from './policy.mjs';

const fail = (message,status=400) => {throw Object.assign(Error(message),{status});};
const unavailable = () => fail('No se pudo consultar el perfil. Vuelve a intentarlo.',503);
const validKeys = (body,...keys) => {
    if (Object.keys(body).some(k => !['action','operation',...keys].includes(k))) fail('Datos de perfil no permitidos.',403);
};
function field(input,limit) {
    if (typeof input!=='string' || Array.from(input).length>limit || /[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(input))
        fail('Revisa el texto y evita etiquetas o caracteres de control.');
    return input.trim();
}

// Canvas adds different JPEG metadata in Chromium and WebKit. Strip all
// application/comment segments and allow only a single 256px baseline scan.
function photo(input) {
    if (input === null) return null;
    const invalid=()=>fail('Usa una foto válida en JPG, PNG o WebP.');
    if (typeof input!=='string' || input.length>90000 || !input.startsWith('/9j/')) invalid();
    let raw;
    try { raw=atob(input); } catch { invalid(); }
    if (btoa(raw)!==input || !raw.endsWith('\xff\xd9')) invalid();
    const word=i=>raw.charCodeAt(i)*256+raw.charCodeAt(i+1);
    let frame=false, quant=false, huffman=false, clean=raw.slice(0,2);
    for (let i=2; i+4<=raw.length;) {
        if (raw.charCodeAt(i)!==255) invalid();
        const marker=raw.charCodeAt(i+1), length=word(i+2);
        if (length<2 || i+length+2>=raw.length) invalid();
        if ((marker>=0xe0 && marker<=0xef) || marker===0xfe) {
            i+=2+length;
            continue;
        }
        if (marker===0xc0) {
            if (frame || length!==17 || raw.charCodeAt(i+4)!==8 || raw.charCodeAt(i+9)!==3 || word(i+5)!==256 || word(i+7)!==256) invalid();
            frame=true;
        } else if (marker===0xda) {
            if (!frame || !quant || !huffman || length!==12) invalid();
            const scan=raw.slice(i+length+2,-2);
            if (!scan || /\xff(?![\x00\xd0-\xd7])/.test(scan)) invalid();
            return btoa(clean+raw.slice(i));
        } else if (marker===0xdb) quant=true;
        else if (marker===0xc4) huffman=true;
        else if (marker!==0xdd) invalid();
        clean+=raw.slice(i,i+length+2);
        i+=2+length;
    }
    invalid();
}

export async function sellerProfile(db,body,actor,sessionHash,hash) {
    const {operation}=body;
    if (operation==='public' || operation==='read') {
        let profile=actor;
        if (operation==='public') {
            validKeys(body,'id');
            if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.id)) fail('Identificador de perfil no válido.');
            const lookup=await db.from('gestores').select('id,nombre_publico,nombre,telefono,estado,activo,parent_id,rol').eq('id',body.id).maybeSingle();
            if (lookup.error) unavailable();
            profile=lookup.data;
            if (!profile || profile.estado!=='activo' || profile.activo===false || actorKind(profile)==='mensajero') return {data:null,error:null};
            if (profile.parent_id) {
                const parent=await db.from('gestores').select('estado,activo,parent_id').eq('id',profile.parent_id).maybeSingle();
                if (parent.error) unavailable();
                if (!parent.data || parent.data.estado!=='activo' || parent.data.activo===false || parent.data.parent_id) return {data:null,error:null};
            }
        } else {
            validKeys(body);
            if (!actor?.id || actorKind(actor)==='mensajero') fail('Inicia sesión como comercial.',403);
        }
        const {data,error}=await db.from('pth_seller_profiles').select('photo,greeting,hours,away').eq('gestor_id',profile.id).maybeSingle();
        if (error) unavailable();
        const card={photo:data?.photo??null,greeting:data?.greeting||'',hours:data?.hours||'',away:data?.away===true};
        if (operation==='public') {
            const name=profile.nombre_publico || profile.nombre?.trim().split(/\s+/)[0] || 'Asesor';
            return {data:{...card,name,telefono:profile.telefono},error:null};
        }
        return {data:{...card,nombre_publico:profile.nombre_publico||''},error:null};
    }

    if (!actor?.id || actorKind(actor)==='mensajero') fail('Inicia sesión como comercial.',403);
    if (operation==='save') {
        validKeys(body,'nombre_publico','greeting','hours','away','photo');
        if (typeof body.away!=='boolean') fail('Selecciona tu disponibilidad.');
        const name=field(body.nombre_publico,40)||null;
        const {data,error}=await db.rpc('pth_save_seller_profile',{
            p_id:actor.id,p_name:name,p_greeting:field(body.greeting,110),p_hours:field(body.hours,60),
            p_away:body.away,p_photo:photo(body.photo)
        });
        if (error || data!==true) fail('No se pudo guardar tu perfil. Vuelve a intentarlo.',503);
        return {data:{nombre_publico:name},error:null};
    }
    if (operation==='password') {
        validKeys(body,'current','next');
        const {current,next}=body;
        if (typeof current!=='string' || !current.trim() || current.length>512 || typeof next!=='string'
            || next!==next.trim() || next===current.trim() || /[\x00-\x1f\x7f]/.test(next)
            || Array.from(next).length<8 || new TextEncoder().encode(next).length>72)
            fail('Usa una contraseña diferente de al menos 8 caracteres, sin espacios en los extremos y de hasta 72 bytes.');
        const rate=await db.rpc('pth_check_login_rate',{p_key:await hash('seller-password:'+actor.id),p_limit:6});
        if (rate.error || rate.data!==true) fail('Demasiados intentos. Espera unos minutos y vuelve a intentar.',429);
        const {data,error}=await db.rpc('pth_change_seller_password',{
            p_id:actor.id,p_session_hash:sessionHash,p_current:current.trim(),p_new:next
        });
        if (error) fail('No se pudo actualizar la contraseña. Comprueba tu acceso antes de reintentar.',503);
        if (data!==true) fail('Comprueba tu contraseña actual e inténtalo de nuevo.',403);
        return {data:{changed:true},error:null};
    }
    fail('Operación de perfil no permitida.');
}
