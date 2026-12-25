// Europe, 1914 to today, and the Caucasus from 1789: hand-made layer, continued. Same rules as data/states/europe.js.
// OUT: outlines used more than once or with other dates than in data/world/. The letters after a name in MADE say how it was made:
// Ck = a Cliopatria outline (source 25), whole, joined or cut along other Cliopatria outlines; Cn = provinces of today from Natural Earth (330)
// that an article names; D = drawn or cut by hand, with a note on what it rests on.
window.STATES=window.STATES||[];
window.UNITS=window.UNITS||{};
(function(){
var OUT={

};
var MADE={};
"".split(' ').forEach(function(s){ var p=s.split('='); MADE[p[0]]=p[1]; });
for(var k in OUT) UNITS['e7_'+k]=OUT[k];
function A(o){ STATES.push(o); }
// a state's story as steps [until, outline, note, extra]; from, steps, and what hand-drawn (D) shapes rest on
function R(from,steps,how){
  return steps.map(function(s){
    var m=MADE[s[1]]||'D', f={f:from,t:s[0],g:m[0],srcs:[].concat(m.indexOf('k')>0?25:[],m.indexOf('n')>0?330:[]),u:['e7_'+s[1]],note:[s[2],m[0]==='D'?how:''].filter(Boolean).join('. ')};
    if(!f.srcs.length) f.srcs=[331];
    from=s[0]; return Object.assign(f,s[3]);
  });
}
// frames for years without a shape: [from, to, outline, note]
function G(id,L){ A({id:id,frames:[].concat.apply([],L.map(function(x){ return R(x[0],[[x[1],x[2],x[3]||'']]); }))}); }
// 1st batch
})();
