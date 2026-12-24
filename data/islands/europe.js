// Islands of the europe map, same format as data/islands.js. add(id, name, box, source, records); a record is
// [from, to, state, what happened, 1 if contested]; 0 as end: until the next record that is not contested, or today.
// Where the state that held an island is not in the data yet (Russian Empire, Knights Hospitaller, Soviet Union), the time is left blank.
// Written for the time before 600; the later records are first versions for parts 2 (600-1200) and 3 (from 1200).
(function(){
if(!/^(europe|mideast|africa)$/.test(REGION.id)) return;
var RR='roman-republic', RE='roman-empire', WR='western-roman-empire', BY='byzantine-empire', GC='greek-city-states', MA='macedonian-empire', AN='antigonid-macedonia', PT='ptolemaic-kingdom',
    VE='republic-of-venice', GE='republic-of-genoa', OT='ottoman-empire', KG='kingdom-of-greece', G3='third-hellenic-republic', NZ='nazi-germany', LA='latin-empire', NI='nicaean-empire',
    NO='old-kingdom-of-norway', KA='kalmar-union', DN='denmark-norway', DE='denmark', SW='kingdom-of-sweden', SC='kingdom-of-scotland', EN='kingdom-of-england', GB='kingdom-of-great-britain', UK='united-kingdom',
    AR='crown-of-aragon', MJ='kingdom-of-majorca', SP='kingdom-of-spain';
function add(id,n,box,src,recs){
  var main=recs.filter(function(r){ return !r[4]; }), also=recs.filter(function(r){ return r[4]; }), held=[];
  function rec(f,t,r,ov){ held.push(Object.assign({y:r[2],f:f,t:t,g:'C',srcs:[src],note:r[3]||''},ov?{ov:1}:{})); }
  main.forEach(function(r,i){   // a holder is cut where a rival comes or goes: both are marked contested as long as they overlap
    var f=r[0], t=r[1]||(main[i+1]?main[i+1][0]:2026.5), cuts=[f,t];
    also.forEach(function(o){ [o[0],o[1]].forEach(function(x){ if(x>f&&x<t) cuts.push(x); }); });
    cuts.sort(function(x,y){ return x-y; }).slice(1).forEach(function(x,k){ if(x>cuts[k]) rec(cuts[k],x,r,also.some(function(o){ return o[0]<x&&o[1]>cuts[k]; })); });
  });
  also.forEach(function(r){ rec(r[0],r[1],r,1); });
  ISLANDS[id]={n:n,box:box,held:held.sort(function(a,b){ return a.f-b.f; })};
}
// Greece since 1912 or 1948: the changes of government, from a given date
var greece=function(from,note){
  return [[1912.8,KG,''],[1924.23,'second-hellenic-republic','Republic from 1924 to 1935'],[1935.84,KG,'Monarchy restored'],[1967.5,'greek-junta','Military rule, 1967 to 1974'],[1976,G3,'']]
    .filter(function(x,i,l){ return !l[i+1]||l[i+1][0]>from; }).map(function(x,i){ return [Math.max(x[0],from),0,x[1],i?x[2]:note]; });
};
var UNION=1707.3288, KIEL=1814.04;

// ---- Mediterranean
add('crete','Crete',[23.4,34.75,26.4,35.75],259,[
  [-3100,0,'minoan-civilization','Palaces of Knossos, Phaistos and Malia from about 1900 BCE'],[-1450,0,'mycenaean-greece','Greek rulers at Knossos; tablets in Linear B'],
  [-1100,0,'greek-dark-ages',''],[-800,0,GC,'Dozens of small cities at war with one another'],[-66.5,0,RR,'Conquered by Metellus in three years of war, 69-67 BCE'],[-26.96,0,RE,''],[395.05,0,BY,''],
  [824,828,'emirate-of-crete','Muslims from Andalusia under Abu Hafs land in the 820s; the exact year is not known',1],[828,0,'emirate-of-crete','Base of a feared fleet'],
  [961.2,0,BY,'Nikephoros Phokas takes Chandax in 961'],[1205,0,VE,'Given to Venice after the Fourth Crusade'],[1645.5,1669.74,OT,'War for Candia, 1645-1669',1],[1669.74,0,OT,'Candia surrenders in September 1669'],
  [1898.94,0,'cretan-state','Self-government under a high commissioner, the Sultan still sovereign in name'],[1908.76,0,KG,'Union declared in 1908, recognised in 1913'],[1941.42,1945.35,NZ,'German occupation after the landing by parachute in May 1941',1]].concat(greece(1924.23,'Republic from 1924 to 1935')));
add('malta','Malta',[14.1,35.75,14.65,36.15],260,[
  [-800,0,'phoenician-colonies','Phoenician settlers'],[-540,0,'carthage','Under Carthage; the date is approximate'],[-217.5,0,RR,'Taken in 218 BCE'],[-26.96,0,RE,''],[395.05,0,WR,''],[455.5,0,'vandal-kingdom','Probably under the Vandals'],
  [534.3,0,BY,''],[870.65,0,'aghlabid-dynasty','Taken after a siege in 870'],[909.2,0,'fatimid-caliphate',''],[950,0,'emirate-of-sicily',''],[1091.1,0,'norman-italy','Roger I makes its rulers his vassals'],[1130.98,0,'kingdom-of-sicily',''],[1282.8,0,AR,'After the Sicilian Vespers'],
  [1798.45,1800.68,'french-first-republic','Taken by Bonaparte in June 1798; the Maltese rose in September'],[1800.68,0,UK,'British protection from 1800, colony from 1813'],[1964.72,0,'malta','Independent on 21 September 1964; republic in 1974']]);
add('mallorca','Mallorca',[2.3,39.2,3.55,40.0],260,[
  [-1000,0,'talaiotic','Stone towers and feared slingers'],[-122.5,0,RR,'Conquered by Metellus Balearicus in 123 BCE'],[-26.96,0,RE,''],[395.05,0,WR,''],[467,0,'vandal-kingdom','Conquered between 461 and 468'],[534.3,0,BY,''],
  [903,0,'emirate-of-cordoba','Taken by Issam al-Khawlani in 902-903'],[929,0,'caliphate-of-cordoba',''],[1015,0,'taifa-of-denia','Ruled from Dénia'],[1076,0,'taifa-of-majorca','Independent when Dénia fell to Zaragoza'],[1116,0,'almoravid-dynasty','Taken after a Pisan and Catalan fleet had sacked Palma'],[1147.25,0,'banu-ghaniya','Governors of the Almoravids, who outlived the dynasty here'],[1203.7,0,'almohad-caliphate',''],
  [1229.998,0,AR,'James I takes Palma on the last day of 1229'],[1276.6,0,MJ,'Kingdom of its own for a younger line'],[1344,0,AR,''],[1516.1,0,SP,'Spain; the changes of government are not listed here']]);
add('menorca','Menorca',[3.75,39.75,4.35,40.12],260,[
  [-1000,0,'talaiotic','Stone towers and T-shaped monuments'],[-122.5,0,RR,'Conquered in 123 BCE'],[-26.96,0,RE,''],[395.05,0,WR,''],[467,0,'vandal-kingdom',''],[534.3,0,BY,''],[903,0,'emirate-of-cordoba',''],[929,0,'caliphate-of-cordoba',''],[1015,0,'taifa-of-denia',''],[1076,0,'taifa-of-majorca',''],
  [1116,0,'almoravid-dynasty',''],[1147.25,0,'banu-ghaniya',''],[1203.7,1231.5,'almohad-caliphate',''],[1287.05,0,AR,'Conquered by Alfonso III in January 1287; until then under Muslim rulers who paid tribute'],[1516.1,0,SP,''],[1708.7,0,GB,'Taken in 1708, ceded in 1713'],[1756.5,1763.4,'kingdom-of-france','French in the Seven Years\' War'],
  [1763.4,0,GB,''],[1782.1,0,SP,''],[1798.86,1802.4,GB,'Last British occupation'],[1802.4,0,SP,'Returned by the peace of Amiens']]);
add('ibiza','Ibiza and Formentera',[1.1,38.6,1.7,39.15],260,[
  [-654,0,'carthage','By tradition a colony of Carthage, founded in 654 BCE'],[-122.5,0,RR,'An ally of Rome after the fall of Carthage'],[-26.96,0,RE,''],[395.05,0,WR,''],[467,0,'vandal-kingdom',''],[534.3,0,BY,''],[903,0,'emirate-of-cordoba',''],[929,0,'caliphate-of-cordoba',''],[1015,0,'taifa-of-denia',''],[1076,0,'taifa-of-majorca',''],
  [1116,0,'almoravid-dynasty',''],[1147.25,0,'banu-ghaniya',''],[1203.7,0,'almohad-caliphate',''],[1235.6,0,AR,'Conquered in 1235'],[1276.6,0,MJ,''],[1344,0,AR,''],[1516.1,0,SP,'']]);

// ---- Aegean. Antiquity up to 146 BCE stays with the mainland districts (coast:1), because leagues and kings changed often
var aegean=function(id,n,box,recs){ add(id,n,box,261,recs); ISLANDS[id].coast=1; };
aegean('lesbos','Lesbos',[25.8,38.9,26.65,39.45],[[395.05,0,BY,''],[1204.3,0,LA,'After the Fourth Crusade'],[1225,0,NI,''],[1261.6,0,BY,''],[1355.5,1462.7,GE,'Fief of the Genoese family Gattilusio'],[1462.7,0,OT,''],[1912.9,0,KG,'Taken in the First Balkan War']].concat(greece(1924.23,'')));
aegean('chios','Chios',[25.8,38.1,26.3,38.65],[[395.05,0,BY,''],[1204.3,0,LA,''],[1225,0,NI,''],[1261.6,0,BY,''],[1304.5,0,GE,'The Genoese Zaccaria family'],[1329.8,0,BY,''],[1346.7,0,GE,'A company of Genoese merchants, the Maona'],[1566.3,0,OT,'The massacre of 1822 followed a rising'],[1912.88,0,KG,'']].concat(greece(1924.23,'')));
aegean('rhodes','Rhodes',[27.65,35.85,28.27,36.5],[[395.05,0,BY,'The Knights of Saint John ruled from about 1310 to 1522'],[1523.0,0,OT,'The knights leave after a siege of six months'],[1912.35,1943.7,'kingdom-of-italy','Seized by Italy in the war with the Ottomans'],[1943.7,1945.35,NZ,'German occupation'],[1947.2,0,KG,'United with Greece in 1947']].concat(greece(1967.5,'Military rule, 1967 to 1974')));
ISLANDS.rhodes.held.forEach(function(h){ if(h.y===BY) h.t=1306.5; });
aegean('naxos','Naxos',[25.3,36.9,25.65,37.25],[[395.05,0,BY,''],[1206.5,0,'duchy-of-the-archipelago','Conquered by the Venetian Marco Sanudo'],[1566.5,0,OT,''],[1830.1,0,KG,'In the first Greek state']].concat(greece(1924.23,'')));
aegean('lemnos','Lemnos',[25.0,39.75,25.5,40.05],[[395.05,0,BY,''],[1912.8,0,KG,'']].concat(greece(1924.23,'')));
ISLANDS.lemnos.held[0].t=1204.3;
aegean('thasos','Thasos',[24.45,40.55,24.85,40.83],[[395.05,1204.3,BY,''],[1455.5,0,OT,'Surrendered by the Gattilusi'],[1912.8,0,KG,'Taken by the Greek navy on 20 October 1912']].concat(greece(1924.23,'')));

// ---- Atlantic. Kiel: the treaty of January 1814 that divided Denmark and Norway
add('iceland','Iceland',[-25,63.2,-13.3,66.7],262,[
  [930,0,'icelandic-commonwealth','Settled from 874 by tradition; the Althing met from 930'],[1262.5,0,NO,'The chiefs swear loyalty to the king of Norway, 1262-1264'],[1397.45,0,KA,''],[1523.5,0,DN,''],[KIEL,0,DE,'Kept by Denmark when it lost Norway'],[1918.92,0,'kingdom-of-iceland','Sovereign state, same king as Denmark'],
  [1944.46,0,'republic-of-iceland','Republic on 17 June 1944']]);
add('faroes','Faroe Islands',[-7.75,61.35,-6.2,62.45],262,[[1035,0,NO,'Norse settlers since the 9th century; under the Norwegian crown from 1035'],[1397.45,0,KA,''],[1523.5,0,DN,''],[KIEL,0,DE,'Home rule since 1948']]);
var north=function(first,pawn){ return [[80,843,'picts',''],[875,0,NO,first],[pawn,0,SC,'Pledged for the dowry of Margaret of Denmark and annexed by Scotland on 20 February 1472'],[UNION,0,GB,'Great Britain after the union of 1707'],[1801,0,UK,'']]; };
add('orkney','Orkney',[-3.45,58.7,-2.35,59.42],262,north('Norse earldom of Orkney; the founding date is approximate',1468.7));
add('shetland','Shetland',[-2.2,59.8,-0.7,60.9],262,north('Norse settlement; the date is approximate',1469.4));
add('man','Isle of Man',[-4.85,54.03,-4.3,54.43],263,[[410.5,0,'brythons','Britons, then Gaels; dates unknown'],[850,0,'kingdom-of-the-isles','Norse rulers; who held the island before 1079 is uncertain'],[1079,0,'kingdom-of-the-isles','Godred Crovan takes the island'],[1266.5,0,'kingdom-of-alba','Sold by Norway in the treaty of Perth'],[1294,0,SC,''],[1333.5,0,EN,'Lords under the English crown; not part of the kingdom itself'],
  [UNION,0,GB,'The lordship went back to the Crown in 1765'],[1801,0,UK,'Crown dependency, not part of the United Kingdom']]);
ISLANDS.man.held[0].t=700;
add('outer-hebrides','Outer Hebrides',[-7.75,56.75,-6.1,58.55],263,[[80,0,'picts',''],[850,0,'kingdom-of-the-isles','Norse rulers; the dates before 1079 are uncertain'],[1266.5,0,'kingdom-of-alba','By the treaty of Perth'],[1294,0,SC,'Under the Lords of the Isles until 1493'],[UNION,0,GB,''],[1801,0,UK,'']]);
ISLANDS['outer-hebrides'].held[0].t=800;

// ---- Baltic
add('gotland','Gotland',[18.0,56.85,19.4,58.02],263,[[-1750,0,'nordic-bronze-age','Stone ships and cairns'],[-500,0,'nordic-iron-age',''],[50,0,'svear','Its people kept their own law; the bond with the Swedes was loose'],[600,0,'scandinavian-minor-kingdoms',''],[1000,0,SW,'Under the Swedish king, with its own law'],[1361.57,0,'kingdom-of-denmark','Valdemar Atterdag takes Visby'],
  [1397.45,0,KA,'Pirates and the Teutonic Order held it for some years, 1394-1408'],[1523.5,0,DN,''],[1645.6,0,SW,'Peace of Brömsebro']]);
add('oland','Öland',[16.3,56.18,17.2,57.4],263,[[-1750,0,'nordic-bronze-age',''],[-500,0,'nordic-iron-age',''],[50,0,'gotar',''],[600,0,'scandinavian-minor-kingdoms',''],[1000,0,SW,''],[1397.45,0,KA,''],[1523.45,0,SW,'']]);
add('bornholm','Bornholm',[14.65,54.97,15.2,55.32],263,[[-1750,0,'nordic-bronze-age',''],[-500,0,'nordic-iron-age',''],[50,0,'danes',''],[600,0,'scandinavian-minor-kingdoms',''],[958,0,'kingdom-of-denmark',''],[1397.45,0,KA,''],[1523.5,0,DN,'Pawned to Lübeck for fifty years from 1525'],[1658.2,1660.4,SW,'Ceded to Sweden; the islanders rose and gave themselves back to Denmark'],[1660.4,0,DN,''],[KIEL,0,DE,'Soviet troops stayed from May 1945 to April 1946']]);
add('aland','Åland',[19.3,59.85,21.1,60.5],263,[[-1750,0,'nordic-bronze-age',''],[-500,0,'nordic-iron-age',''],[50,0,'svear',''],[600,0,'scandinavian-minor-kingdoms',''],[1000,0,SW,''],[1397.45,0,KA,''],[1523.45,1809.7,SW,'Ceded to Russia with Finland in 1809'],[1917.93,0,'republic-of-finland','Self-government confirmed by the League of Nations in 1921']]);
})();
