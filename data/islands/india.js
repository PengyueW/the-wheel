// Islands of the india map, same format as data/islands.js.
Object.assign(window.ISLANDS,{
maldives:{n:'Maldives',pt:[[73.5,4.18],[73.0,6.8],[73.4,1.9],[73.1,-0.62]],held:[
 {y:'maldives',f:1153,t:1558,g:'C',srcs:[475],note:'Four circles mark the long chain of atolls, with Male in the middle. The last Buddhist king became a Muslim in 1153 (or 1193).'},
 {y:'portuguese-colonies',f:1558,t:1573,g:'C',srcs:[475],note:'A small Portuguese garrison sent from Goa, driven out after fifteen years.'},
 {y:'maldives',f:1573,t:1968.86,g:'C',srcs:[475],note:'The Dutch in Ceylon and later the British had influence over the sultans; a British protectorate by treaty from 1887 to 1965.'}]}
});
// the atolls are too small for the outlines in data/basemap/india.js: four circles of 0.2 degrees, larger than the islands
if(window.BASEMAP&&BASEMAP.islands&&REGION.id==='india') BASEMAP.islands.push({id:'maldives',r:ISLANDS.maldives.pt.map(function(p){
  var r=[]; for(var i=0;i<16;i++) r.push([+(p[0]+0.2*Math.cos(i*Math.PI/8)).toFixed(3),+(p[1]+0.2*Math.sin(i*Math.PI/8)).toFixed(3)]); return r; })});
