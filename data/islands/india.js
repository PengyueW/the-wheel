// Islands of the india map, same format as data/islands.js.
Object.assign(window.ISLANDS,{
maldives:{n:'Maldives',pt:[[73.5,4.18],[73.0,6.8],[73.4,1.9],[73.1,-0.62]],held:[
 {y:'maldives',f:1153,t:1558,g:'C',srcs:[475],note:'Four circles mark the long chain of atolls, with Male in the middle. The last Buddhist king became a Muslim in 1153 (or 1193).'},
 {y:'portuguese-colonies',f:1558,t:1573,g:'C',srcs:[475],note:'A small Portuguese garrison sent from Goa, driven out after fifteen years.'},
 {y:'maldives',f:1573,t:1968.86,g:'C',srcs:[475],note:'The Dutch in Ceylon and later the British had influence over the sultans; a British protectorate by treaty from 1887 to 1965.'}]},
ternate:{n:'Ternate',pt:[[127.33,0.8]],held:[
 {y:'ternate-sultanate',f:1257,t:1606.3,g:'C',srcs:[473],note:'The first year is traditional. The Portuguese had a fort here from 1522 to 1575.'},
 {y:'ternate-sultanate',f:1606.3,t:1663,ov:1,g:'C',srcs:[473],note:'The sultanate came back in 1607 with the help of the Dutch, who built a fort at Malayo.'},
 {y:'spanish-empire',f:1606.3,t:1663,ov:1,g:'C',srcs:[473],note:'Spain took the old Portuguese fort in 1606 and stayed until about 1663.'},
 {y:'ternate-sultanate',f:1663,t:1757.5,g:'C',srcs:[473],note:'With a Dutch fort.'}]},
tidore:{n:'Tidore',pt:[[127.41,0.68]],held:[{y:'tidore-sultanate',f:1300,t:1757.5,g:'C',srcs:[473],note:'The first year is that of this map; the sultanate is older in the tradition.'}]},
banda:{n:'Banda Islands',pt:[[129.9,-4.55]],held:[{y:'dutch-east-india-company',f:1621.2,t:1757.5,g:'C',srcs:[473],note:'Conquered in 1621 for the sake of nutmeg; most of the people were killed, driven out or enslaved. Before that the villages had no common ruler.'}]}
});
// three small islands of the coastline get their names here, so that they follow the records above
if(window.BASEMAP&&BASEMAP.islands&&REGION.id==='india') ['ternate','tidore','banda'].forEach(function(k){
  var p=ISLANDS[k].pt[0], near=function(s){ return Math.hypot(s.r[0][0][0]-p[0],s.r[0][0][1]-p[1]); };
  var s=BASEMAP.islands.filter(function(s){ return !s.id; }).sort(function(a,b){ return near(a)-near(b); })[0]; if(s&&near(s)<0.15) s.id=k; });
// the atolls are too small for the outlines in data/basemap/india.js: four circles of 0.2 degrees, larger than the islands
if(window.BASEMAP&&BASEMAP.islands&&REGION.id==='india') BASEMAP.islands.push({id:'maldives',r:ISLANDS.maldives.pt.map(function(p){
  var r=[]; for(var i=0;i<16;i++) r.push([+(p[0]+0.2*Math.cos(i*Math.PI/8)).toFixed(3),+(p[1]+0.2*Math.sin(i*Math.PI/8)).toFixed(3)]); return r; })});
