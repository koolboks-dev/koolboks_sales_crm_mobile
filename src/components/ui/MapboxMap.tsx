import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Modal, Platform, Pressable, View } from 'react-native';
import { WebView as RNWebView, type WebViewMessageEvent } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Maximize2, X } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import { reverseGeocode } from '@/utils/reverseGeocode';
import { focusPoints } from '@/utils/fieldActivity';
import { WEB_URL } from '@/config';
import Text from '@/components/ui/Text';

// The web's MapboxMap (components/features/manager/MapboxMap) on the phone: the same Mapbox GL map,
// streets style (dark at night), run in a WebView. Each route is a line through its numbered stops
// (red ring = outside the customer's location), people are initials markers, customers grey dots;
// tap anything for its details, its address and a link to Google Maps. Without a Mapbox token, or
// if Mapbox refuses it, it falls back to OpenStreetMap tiles as the web's TileMap does.

// The package types its props as `WebViewProps & undefined` (never) unless given a props type.
const WebView = RNWebView<object>;

export const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? '';
/** False where the map can't run (the web build of the app): draw something else there. */
export const canShowMap = Platform.OS !== 'web';

export type LatLng = { lat: number; lng: number };
export interface MapRoute {
	id: string;
	label: string;
	color: string;
	/** photo: a picture taken at the stop, shown when it's tapped. */
	points: (LatLng & { title: string; flagged?: boolean; photo?: string })[];
	/** Only the line, without a numbered stop at each point (a trail of many). */
	lineOnly?: boolean;
}
export interface MapPin extends LatLng {
	id: string;
	title: string;
	/** What it is, under the title when tapped (default: Customer). */
	kind?: string;
}
/** Someone's latest position: a round marker with their initials. */
export interface MapPersonMarker extends LatLng {
	id: string;
	name: string;
	color: string;
	/** Lines under the name when tapped (position, last seen…). */
	detail: string[];
	/** Pulses in its colour (just came online). */
	glow?: boolean;
}

type Data = { routes: MapRoute[]; pins: MapPin[]; people: MapPersonMarker[] };
type Msg = { ready?: boolean; failed?: boolean; open?: string; geo?: string; lat?: number; lng?: number };

const MAPBOX_JS = 'https://api.mapbox.com/mapbox-gl-js/v3.31.0/mapbox-gl';
const MAPLIBRE_JS = 'https://unpkg.com/maplibre-gl@5.24.2/dist/maplibre-gl';

/** The page in the WebView. It talks to the app with postMessage and is driven by kbSet / kbFit / kbFocus / kbAddress. */
export const mapPage = (token: string, dark: boolean, interactive: boolean) => `<!doctype html>
<html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
html,body,#map{margin:0;padding:0;width:100%;height:100%;background:${dark ? '#1f2937' : '#e8e4dc'};overflow:hidden}
.pop{font:13px/1.4 -apple-system,system-ui,Roboto,sans-serif;color:#1f2937;max-width:240px}
.pop img{display:block;width:220px;height:150px;object-fit:cover;border-radius:6px;margin-bottom:6px;background:#f3f4f6}
.pop b{display:block;font-weight:600}
.pop .l{color:#6b7280}
.pop .a{margin-top:6px}
.pop .k{display:block;margin-top:6px;color:#B85A0A;text-decoration:underline}
.person{width:34px;height:34px;border-radius:9999px;color:#fff;font:700 12px -apple-system,system-ui,Roboto,sans-serif;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);padding:0}
@keyframes glow{0%{box-shadow:0 0 0 0 var(--glow),0 2px 6px rgba(0,0,0,.35)}70%{box-shadow:0 0 0 16px transparent,0 2px 6px rgba(0,0,0,.35)}100%{box-shadow:0 0 0 0 transparent,0 2px 6px rgba(0,0,0,.35)}}
.mapboxgl-popup-content,.maplibregl-popup-content{border-radius:10px;padding:10px 12px}
</style>
</head><body><div id="map"></div>
<script>
var TOKEN=${JSON.stringify(token)},DARK=${dark},INTERACTIVE=${interactive},LAGOS=[3.3792,6.5244];
var lib=null,map=null,ready=false,mapbox=false,markers=[],data={routes:[],pins:[],people:[]},pending={},nextId=1;
function post(o){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(o))}
function load(base){return new Promise(function(ok,no){var l=document.createElement('link');l.rel='stylesheet';l.href=base+'.css';document.head.appendChild(l);var s=document.createElement('script');s.src=base+'.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function initials(n){return n.split(/\\s+/).filter(Boolean).slice(0,2).map(function(w){return w[0].toUpperCase()}).join('')}
function gmaps(lat,lng){return 'https://www.google.com/maps/search/?api=1&query='+lat+','+lng}
function routeLink(r){if(!r||!r.points.length)return null;var p=r.points,o=p[0],d=p[p.length-1];var via=p.slice(1,-1).slice(0,9).map(function(x){return x.lat+','+x.lng}).join('|');return 'https://www.google.com/maps/dir/?api=1&origin='+o.lat+','+o.lng+'&destination='+d.lat+','+d.lng+(via?'&waypoints='+encodeURIComponent(via):'')}
function link(parent,href,text){if(!href)return;var a=el('a','k',text);a.href='#';a.addEventListener('click',function(e){e.preventDefault();post({open:href})});parent.appendChild(a)}
/* A popup body from text nodes (never HTML from data), the photo on top when there is one, then the address (asked of the app) and the links. */
function body(title,lines,lat,lng,route,photo){
 var b=el('div','pop');
 if(photo){var i=el('img');i.src=photo;i.alt=title;b.appendChild(i)}
 b.appendChild(el('b',null,title));
 (lines||[]).filter(Boolean).forEach(function(t){b.appendChild(el('div','l',t))});
 var a=el('div','a','Finding the address\\u2026');b.appendChild(a);
 var id=String(nextId++);pending[id]=a;post({geo:id,lat:lat,lng:lng});
 link(b,route,'See the route in Google Maps');
 link(b,gmaps(lat,lng),route?'Only this place':'Open in Google Maps');
 return b}
window.kbAddress=function(id,text){var a=pending[id];if(a){a.textContent=text;delete pending[id]}};
function geo(){var d=data;return{
 lines:{type:'FeatureCollection',features:d.routes.filter(function(r){return r.points.length>1}).map(function(r){return{type:'Feature',properties:{color:r.color,title:r.label,route:r.id},geometry:{type:'LineString',coordinates:r.points.map(function(p){return[p.lng,p.lat]})}}})},
 stops:{type:'FeatureCollection',features:[].concat.apply([],d.routes.filter(function(r){return!r.lineOnly}).map(function(r){return r.points.map(function(p,i){return{type:'Feature',properties:{color:r.color,n:String(i+1),flagged:!!p.flagged,title:r.label,route:r.id,line:'Stop '+(i+1)+': '+p.title,photo:p.photo||''},geometry:{type:'Point',coordinates:[p.lng,p.lat]}}})}))},
 customers:{type:'FeatureCollection',features:d.pins.map(function(p){return{type:'Feature',properties:{title:p.title,kind:p.kind||'Customer'},geometry:{type:'Point',coordinates:[p.lng,p.lat]}}})}}}
function popup(lngLat,node,offset){new lib.Popup({offset:offset||12,closeButton:false,maxWidth:'260px'}).setLngLat(lngLat).setDOMContent(node).addTo(map)}
function findRoute(id){return data.routes.filter(function(r){return r.id===id})[0]}
function render(){
 if(!ready)return;var g=geo();
 map.getSource('customers').setData(g.customers);map.getSource('lines').setData(g.lines);map.getSource('stops').setData(g.stops);
 markers.forEach(function(m){m.remove()});
 markers=data.people.map(function(p){
  var b=el('button','person',initials(p.name));b.style.background=p.color;b.setAttribute('aria-label',p.name);
  if(p.glow){b.style.setProperty('--glow',p.color);b.style.animation='glow 1.6s ease-out infinite'}
  b.addEventListener('click',function(e){e.stopPropagation();popup([p.lng,p.lat],body(p.name,p.detail,p.lat,p.lng),40)});
  return new lib.Marker({element:b,anchor:'bottom',offset:[0,-10]}).setLngLat([p.lng,p.lat]).addTo(map)})}
/* pts: what the view fits (the app leaves out strays far from the rest). */
window.kbFit=function(pts){
 if(!ready)return;pts=pts||[];
 if(!pts.length)map.easeTo({center:LAGOS,zoom:10,duration:600});
 else if(pts.length===1)map.easeTo({center:[pts[0].lng,pts[0].lat],zoom:14,duration:600});
 else{var ln=pts.map(function(p){return p.lng}),la=pts.map(function(p){return p.lat});map.fitBounds([[Math.min.apply(null,ln),Math.min.apply(null,la)],[Math.max.apply(null,ln),Math.max.apply(null,la)]],{padding:50,maxZoom:15,duration:700})}};
window.kbSet=function(d){data=d;render()};
window.kbFocus=function(lat,lng){if(ready)map.flyTo({center:[lng,lat],zoom:Math.max(map.getZoom(),14),duration:1200})};
function layers(){
 var g=geo();
 map.addSource('customers',{type:'geojson',data:g.customers});map.addSource('lines',{type:'geojson',data:g.lines});map.addSource('stops',{type:'geojson',data:g.stops});
 map.addLayer({id:'customers',type:'circle',source:'customers',paint:{'circle-radius':5,'circle-color':'#6b7280','circle-stroke-color':'#ffffff','circle-stroke-width':1.5,'circle-opacity':0.85}});
 map.addLayer({id:'lines',type:'line',source:'lines',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':['get','color'],'line-width':4,'line-opacity':0.85}});
 map.addLayer({id:'stops',type:'circle',source:'stops',paint:{'circle-radius':11,'circle-color':['get','color'],'circle-stroke-color':['case',['get','flagged'],'#dc2626','#ffffff'],'circle-stroke-width':['case',['get','flagged'],3,2]}});
 map.addLayer({id:'stop-numbers',type:'symbol',source:'stops',layout:{'text-field':['get','n'],'text-size':11,'text-font':mapbox?['DIN Pro Bold','Arial Unicode MS Bold']:['Open Sans Semibold'],'text-allow-overlap':true,'text-ignore-placement':true},paint:{'text-color':'#ffffff'}});
 function tap(layer,make){map.on('click',layer,function(e){var f=e.features&&e.features[0];if(!f)return;
  if(layer==='lines'&&map.queryRenderedFeatures(e.point,{layers:['stops','customers']}).length)return;
  var c=f.geometry.type==='Point'?f.geometry.coordinates:[e.lngLat.lng,e.lngLat.lat];var p=f.properties||{};
  popup(c,make(p,c[1],c[0]))})}
 tap('stops',function(p,lat,lng){return body(String(p.title),[String(p.line)],lat,lng,routeLink(findRoute(p.route)),p.photo?String(p.photo):'')});
 tap('customers',function(p,lat,lng){return body(String(p.title),[String(p.kind)],lat,lng)});
 tap('lines',function(p,lat,lng){return body(String(p.title),[],lat,lng,routeLink(findRoute(p.route)))});
 ready=true;render();post({ready:true})}
function start(useMapbox){
 mapbox=useMapbox;ready=false;
 load(useMapbox?'${MAPBOX_JS}':'${MAPLIBRE_JS}').then(function(){
  lib=useMapbox?window.mapboxgl:window.maplibregl;
  var style;
  if(useMapbox){lib.accessToken=TOKEN;style=DARK?'mapbox://styles/mapbox/dark-v11':'mapbox://styles/mapbox/streets-v12'}
  else style={version:8,glyphs:'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',sources:{osm:{type:'raster',tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],tileSize:256,maxzoom:19,attribution:'\\u00a9 OpenStreetMap contributors'}},layers:[{id:'osm',type:'raster',source:'osm'}]};
  /* On a page that scrolls, one finger scrolls the page and two move the map; full screen moves it with one. */
  map=new lib.Map({container:'map',style:style,center:LAGOS,zoom:10,attributionControl:true,cooperativeGestures:!INTERACTIVE,pitchWithRotate:false,dragRotate:false});
  map.touchZoomRotate.disableRotation();
  map.addControl(new lib.NavigationControl({showCompass:false}),'top-right');
  map.on('error',function(e){var s=e&&e.error&&e.error.status;if(mapbox&&(s===401||s===403)){map.remove();start(false)}});
  map.on('load',layers);
 }).catch(function(){if(useMapbox)start(false);else post({failed:true})})}
start(!!TOKEN);
</script></body></html>`;

function MapFrame({ data, fitKey, focus, interactive }: { data: Data; fitKey: string; focus?: { key: string; lat: number; lng: number } | null; interactive: boolean }) {
	const { isDarkMode } = useTheme();
	const web = useRef<InstanceType<typeof WebView>>(null);
	const [ready, setReady] = useState(false);
	const [failed, setFailed] = useState(false);
	const html = useMemo(() => mapPage(MAPBOX_TOKEN, isDarkMode, interactive), [isDarkMode, interactive]);
	const run = useCallback((js: string) => web.current?.injectJavaScript(`${js};true;`), []);
	const latest = useRef(data);

	// New data into the map (routes, pins and people redraw).
	useEffect(() => {
		latest.current = data;
		if (ready) run(`window.kbSet(${JSON.stringify(data)})`);
	}, [ready, data, run]);
	// Fit everything in view when the filters change (not on every refetch).
	useEffect(() => {
		if (!ready) return;
		// Strays far from everyone else (a customer saved in another country) don't zoom the map out.
		const { routes, pins, people } = latest.current;
		const pts = focusPoints<LatLng>([...people, ...routes.flatMap((r) => r.points), ...pins]).map((p) => ({ lat: p.lat, lng: p.lng }));
		run(`window.kbFit(${JSON.stringify(pts)})`);
		// Only when the filters change or the map first becomes ready.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ready, fitKey]);
	// Someone who just came online: fly there.
	const focusKey = focus?.key;
	useEffect(() => {
		if (ready && focus) run(`window.kbFocus(${focus.lat},${focus.lng})`);
		// Only when a new focus arrives.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ready, focusKey]);

	const onMessage = (e: WebViewMessageEvent) => {
		let m: Msg;
		try {
			m = JSON.parse(e.nativeEvent.data) as Msg;
		} catch {
			return;
		}
		if (m.ready) setReady(true);
		if (m.failed) setFailed(true);
		if (m.open && /^https:\/\/(www\.)?google\.com\/maps\//.test(m.open)) void Linking.openURL(m.open);
		if (m.geo && typeof m.lat === 'number' && typeof m.lng === 'number') {
			const { geo, lat, lng } = m;
			void reverseGeocode(lat, lng)
				.catch(() => '')
				.then((address) => run(`window.kbAddress(${JSON.stringify(geo)},${JSON.stringify(address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`)})`));
		}
	};

	if (failed) {
		return (
			<View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 }}>
				<Text tone="tertiary" size={13} style={{ textAlign: 'center' }}>
					The map couldn’t load. Check your connection and try again.
				</Text>
			</View>
		);
	}
	return (
		<WebView
			ref={web}
			source={{ html, baseUrl: WEB_URL || 'https://localhost/' }}
			originWhitelist={['*']}
			onMessage={onMessage}
			onLoadStart={() => setReady(false)}
			javaScriptEnabled
			domStorageEnabled
			nestedScrollEnabled
			scrollEnabled={false}
			bounces={false}
			overScrollMode="never"
			setSupportMultipleWindows={false}
			// Links leave through the app (Google Maps); the page itself never navigates.
			onShouldStartLoadWithRequest={(r: { url: string }) => r.url === 'about:blank' || r.url.startsWith(WEB_URL || 'https://localhost/')}
			style={{ flex: 1, backgroundColor: 'transparent' }}
		/>
	);
}

/**
 * The map, `height` tall, with a button to open it full screen. Re-fits to the data whenever
 * `fitKey` changes (a new day, business unit or person), and flies to `focus` when its key changes.
 */
export default function MapboxMap({
	routes,
	pins,
	people = [],
	fitKey,
	height = 320,
	focus,
	label = 'Map',
}: {
	routes: MapRoute[];
	pins: MapPin[];
	people?: MapPersonMarker[];
	fitKey: string;
	height?: number;
	focus?: { key: string; lat: number; lng: number } | null;
	/** Read out by screen readers. */
	label?: string;
}) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const [full, setFull] = useState(false);
	const data = useMemo<Data>(() => ({ routes, pins, people }), [routes, pins, people]);
	if (!canShowMap) return null;
	return (
		<View accessibilityLabel={label} style={{ height, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}>
			{full ? null : <MapFrame data={data} fitKey={fitKey} focus={focus} interactive={false} />}
			<Pressable
				onPress={() => setFull(true)}
				accessibilityRole="button"
				accessibilityLabel="Open the map full screen"
				hitSlop={6}
				style={{ position: 'absolute', left: 10, top: 10, width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#d1d5db' }}
			>
				<Maximize2 size={16} color="#1f2937" />
			</Pressable>
			<Modal visible={full} animationType="slide" onRequestClose={() => setFull(false)} statusBarTranslucent>
				<View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
					<View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 8 }}>
						<Text weight="semibold" size={16} style={{ flex: 1 }} numberOfLines={1}>
							{label}
						</Text>
						<Pressable onPress={() => setFull(false)} accessibilityRole="button" accessibilityLabel="Close the map" hitSlop={8} style={{ padding: 6 }}>
							<X size={22} color={colors.textPrimary} />
						</Pressable>
					</View>
					<View style={{ flex: 1, paddingBottom: insets.bottom }}>{full ? <MapFrame data={data} fitKey={fitKey} focus={focus} interactive /> : null}</View>
				</View>
			</Modal>
		</View>
	);
}
