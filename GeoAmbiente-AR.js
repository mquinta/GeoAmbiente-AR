// GeoAmbiente AR | 0.1 | Matías Quintana | Google Earth Engine
// Sectores de prueba, no límites oficiales. Fechas finales excluidas (UTC).
// Para usar un límite propio, reemplace null por ee.FeatureCollection('...').geometry().
var limite = null;
var sitios = [
  {'Areco · San Antonio':[-59.57,-34.25,-59.37,-34.13],
   'Arrecifes · ciudad':[-60.20,-34.13,-60.01,-33.99],
   'Delta · San Pedro':[-59.75,-33.72,-59.49,-33.54],
   'Salado del Norte · Santa Fe':[-60.85,-31.65,-60.68,-31.48],
   'Paraná · Corrientes':[-58.98,-27.55,-58.76,-27.39]},
  {'Sierras de Córdoba · Capilla del Monte':[-64.64,-30.96,-64.39,-30.72],
   'Patagonia · El Bolsón':[-71.64,-42.03,-71.39,-41.80],
   'Cuyo · Potrerillos':[-69.32,-33.04,-69.10,-32.84],
   'Islas Lechiguanas · sector sur':[-59.93,-33.59,-59.65,-33.40],
   'Mesopotamia · Iberá':[-57.42,-28.65,-57.12,-28.41]}];
var fechas = [['2024-01-01','2024-02-15','2024-03-12','2024-04-06'],
              ['2024-08-10','2024-09-15','2024-10-01','2024-10-31']];
var modo = ui.Select(['GeoFlood-AR · Inundaciones','GeoFire-AR · Incendios'],null,'GeoFlood-AR · Inundaciones');
var sitio = ui.Select([]), zona = ui.Select(['Sector de ejemplo','Último dibujo','Límite de código'],null,'Sector de ejemplo');
var campos = fechas[0].map(function(x){return ui.Textbox('AAAA-MM-DD',x,null,false,{width:'117px',margin:'3px'});});
var umbral = ui.Textbox('Valor','3',null,false,{width:'75px'});
var leyenda = ui.Label(''), info = ui.Label(''), salida = null, turno = 0;
var mapa = ui.Map();
var dibujo = mapa.drawingTools();
dibujo.setShown(true); dibujo.setDrawModes(['polygon','rectangle']);
function fila(items){return ui.Panel(items,ui.Panel.Layout.flow('horizontal'));}
function nota(s){return ui.Label(s,{color:'#486075',fontSize:'12px',margin:'4px 8px'});}
function estado(s){info.setValue(s);}
function limpiar(){turno++; salida=null; exportar.setDisabled(true); mapa.layers().reset(); estado('Configurá el análisis y pulsá Calcular.');}
function sector(){return ee.Geometry.Rectangle(sitios[indice()][sitio.getValue()],null,false);}
function indice(){return modo.getValue().indexOf('GeoFire')===0?1:0;}
function ubicar(){limpiar();if(sitio.getValue()){var r=sector();mapa.centerObject(r,10);mapa.addLayer(ee.FeatureCollection([ee.Feature(r)]).style({color:'12bfa4',fillColor:'00000000'}),{},'Sector de ejemplo');}}
function cambiar(){var k=indice(), nombres=Object.keys(sitios[k]);sitio.items().reset(nombres);sitio.setValue(nombres[0],false);
  campos.forEach(function(c,i){c.setValue(fechas[k][i],false);});
  umbral.setValue(k?'0.27':'3',false);leyenda.setValue(k?'dNBR mínimo':'Caída VV mínima (dB)');
  zona.setValue('Sector de ejemplo',false);ubicar();}
function area(){var z=zona.getValue();if(z==='Sector de ejemplo')return sector();if(z==='Límite de código')return limite;
  var l=dibujo.layers();if(!l.length())return null;var g=l.get(l.length()-1).geometries();return g.length()?g.get(g.length()-1):null;}
function fechaOK(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
function calcular(){
  limpiar();var id=turno,k=indice(),a=area(),d=campos.map(function(x){return x.getValue().trim();}),u=Number(umbral.getValue());
  if(!a)return estado('Dibujá un polígono o definí el límite en el código.');
  if(!d.every(fechaOK)||!(d[0]<d[1]&&d[1]<=d[2]&&d[2]<d[3]))return estado('Revisá fechas y orden. Usá períodos sin superposición.');
  if(!(u>0&&u<=(k?2:30)))return estado('Umbral inválido. Usá punto decimal.');
  var nombre=zona.getValue()==='Sector de ejemplo'?sitio.getValue():zona.getValue();
  mapa.centerObject(a);estado('Buscando escenas comparables…');
  var col=ee.ImageCollection(k?'COPERNICUS/S2_SR_HARMONIZED':'COPERNICUS/S1_GRD').filterBounds(a);
  if(!k)col=col.filter(ee.Filter.eq('instrumentMode','IW')).filter(ee.Filter.listContains('transmitterReceiverPolarisation','VV')).map(function(im){return im.set('track',ee.String(im.get('orbitProperties_pass')).cat('_').cat(ee.Number(im.get('relativeOrbitNumber_start')).format('%d')));});
  var antes=col.filterDate(d[0],d[1]),despues=col.filterDate(d[2],d[3]);
  var inventario=k?ee.Dictionary({a:antes.size(),b:despues.size()}):ee.Dictionary({a:antes.aggregate_histogram('track'),b:despues.aggregate_histogram('track')});
  inventario.evaluate(function(v,e){if(id!==turno)return;if(e)return estado(String(e));
    var orb='S2',n=v.a,m=v.b;
    if(!k){var pares=Object.keys(v.a||{}).filter(function(t){return v.b&&v.b[t];}).sort(function(x,y){return Math.min(v.a[y],v.b[y])-Math.min(v.a[x],v.b[x]);});
      if(!pares.length)return estado('Sin órbita común. Ampliá ambos períodos.');orb=pares[0];n=v.a[orb];m=v.b[orb];
      antes=antes.filter(ee.Filter.eq('track',orb));despues=despues.filter(ee.Filter.eq('track',orb));}
    if(!n||!m)return estado('Faltan escenas. Ampliá las fechas.');
    estado('Calculando superficie a 20 m…');
    function preparar(im){if(!k)return im.select('VV').rename('indice');
      var s=im.select('SCL'),ok=s.eq(4).or(s.eq(5)).or(s.eq(6)).or(s.eq(2));
      return im.normalizedDifference(['B8A','B12']).rename('indice').addBands(im.select(['B4','B3','B2'])).updateMask(ok);}
    var pre=antes.map(preparar).median().clip(a),post=despues.map(preparar).median().clip(a);
    var x=pre.select('indice'),y=post.select('indice'),delta=x.subtract(y).rename('cambio');
    var hit=delta.gte(u).and(k?x.gt(0.2):y.lt(-16).and(x.gt(-16)));
    var agua=ee.Image('JRC/GSW1_4/GlobalSurfaceWater').select('seasonality').unmask(0).gte(10);
    hit=hit.and(agua.not()).rename('candidato');
    var vis=k?{bands:['B4','B3','B2'],min:100,max:3300}:{min:-25,max:0};
    mapa.addLayer(pre,vis,'Antes',false);mapa.addLayer(post,vis,'Después');
    mapa.addLayer(delta,{min:0,max:k?0.8:8,palette:['f7f5ed','ffbc52','942532']},k?'dNBR':'Caída VV (dB)',false);
    mapa.addLayer(agua.clip(a).selfMask(),{palette:['355bb7']},'Agua habitual JRC ≥10 meses',false);
    mapa.addLayer(hit.selfMask(),{palette:[k?'ff5528':'00e1ff']},k?'Posible quema':'Posible inundación');
    var ha=ee.Image.pixelArea().divide(10000);
    var stats=ha.rename('total').addBands(ha.updateMask(delta.mask()).rename('valida')).addBands(ha.multiply(hit).rename('detectada')).reduceRegion({reducer:ee.Reducer.sum(),geometry:a,scale:20,crs:'EPSG:4326',maxPixels:1e8,tileScale:4});
    stats.evaluate(function(r,err){if(id!==turno)return;if(err)return estado(String(err));if(!r.valida)return estado('Sin píxeles comunes válidos. Cambiá fechas o sector.');
      var pct=100*r.valida/r.total;
      estado((k?'Posible quema':'Posible inundación')+' · '+r.detectada.toFixed(1)+' ha | cobertura '+pct.toFixed(1)+' % | '+n+' / '+m+' escenas · '+orb+(pct<80?' | Cobertura parcial.':''));
      var meta={aoi:nombre,inicio_pre:d[0],fin_pre_excl:d[1],inicio_post:d[2],fin_post_excl:d[3],sensor:orb,umbral:u,pre_n:n,post_n:m,total_ha:r.total,validas_ha:r.valida,candidatas_ha:r.detectada,cobertura_pct:pct,escala_nominal_m:20,crs:"EPSG:4326"};
      salida={a:a,tag:(k?'GeoFire':'GeoFlood')+'_'+d[2].replace(/-/g,''),img:x.rename('antes').addBands(y.rename('despues')).addBands(delta).addBands(hit).toFloat().unmask(-9999,false).clip(a),tabla:ee.FeatureCollection([ee.Feature(null,meta)])};exportar.setDisabled(false);
    });
  });
}
var exportar=ui.Button('Crear tareas',function(){if(!salida)return;
  Export.image.toDrive({image:salida.img,description:salida.tag,region:salida.a,scale:20,crs:'EPSG:4326',maxPixels:1e8,fileFormat:'GeoTIFF',formatOptions:{noData:-9999}});
  Export.table.toDrive({collection:salida.tabla,description:salida.tag+'_resumen',fileFormat:'CSV'});
  exportar.setDisabled(true);print('En Tasks, iniciá las dos tareas para guardar en Drive.');},true);
var panel=ui.Panel([ui.Label('GeoAmbiente  /  AR',{fontSize:'20px',fontWeight:'bold',color:'#08685e'}),modo,sitio,zona,
  nota('Antes · inicio y fin excluido'),fila(campos.slice(0,2)),nota('Después · inicio y fin excluido'),fila(campos.slice(2)),fila([leyenda,umbral]),
  fila([ui.Button('Calcular',calcular),exportar]),info,nota('Cian · inundación posible. Naranja · quema posible. Verificá en Capas (Layers). Los sectores son ejemplos, no cuencas completas.'),
  nota('S1 VV < −16 dB después y > −16 antes. S2 dNBR con NBR inicial > 0,2. Se excluye agua habitual JRC. Sequía, cultivos, relieve y sombras pueden confundir la detección. Validá en campo.')],null,{width:'306px'});
ui.root.widgets().reset([panel,mapa]);ui.root.setLayout(ui.Panel.Layout.flow('horizontal'));
modo.onChange(cambiar);sitio.onChange(function(){zona.setValue('Sector de ejemplo',false);ubicar();});zona.onChange(limpiar);
campos.concat([umbral]).forEach(function(c){c.onChange(limpiar);});
function redibujar(){zona.setValue('Último dibujo',false);limpiar();}
dibujo.onDraw(redibujar);dibujo.onEdit(redibujar);dibujo.onErase(limpiar);
cambiar();
