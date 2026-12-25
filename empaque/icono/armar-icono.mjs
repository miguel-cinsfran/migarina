// Arma el ícono de la aplicación con Miga tal como la dibuja la aplicación
// compilada: si cambian el dibujo o sus colores, se corre de nuevo y listo.
//
//   npm run build && npx vite preview --port 4199
//   node empaque/icono/armar-icono.mjs http://localhost:4199 [CARPETA]
//
// Con CARPETA escribe todo ahí, para comparar sin pisar lo que se usa.
// Escribe:
// - empaque/icono/res/: los íconos de Android. compilar-apk.sh los copia
//   a android/, que no se versiona. ic_launcher_monochrome es el del tema del
//   teléfono e ic_stat_miga el de los avisos: Android los pinta de un solo
//   color y solo mira lo opaco.
// - static/iconos/: los de la versión web.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const [url, salida = '.'] = process.argv.slice(2);
if (!url) {
	console.error('Uso: node empaque/icono/armar-icono.mjs URL [CARPETA]');
	process.exit(2);
}
const DENSIDADES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const FONDO = '#2f5d7c';
const CLARO = '#fff6e8';
// El collar de verdad es del azul del fondo y parecía un corte en el cuello.
const COLLAR = '#a9d2ec';
// Lo que se ve del dibujo: el centro y el radio, en unidades del viewBox de
// Gata.svelte. El ícono adaptable mide 108 dp y se ven 72, así que ahí se
// pinta 1,5 veces más lejos.
const CENTRO = { x: 58, y: 45.5 };
const RADIO = 41;

const navegador = await chromium.launch({ headless: true });
const pagina = await navegador.newPage();
await pagina.goto(`${url}/ajustes`);
await pagina.waitForSelector('.gata');
// Fuera de la aplicación no existen las variables del tema: cada color se
// copia ya resuelto.
const partes = await pagina.evaluate((collar) => {
	document.documentElement.dataset.tema = 'claro';
	const original = document.querySelector('.gata');
	const copia = original.cloneNode(true);
	const fuentes = original.querySelectorAll('*');
	copia.querySelectorAll('*').forEach((el, i) => {
		const cs = getComputedStyle(fuentes[i]);
		for (const p of ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'])
			el.setAttribute(p, cs.getPropertyValue(p));
	});
	copia.querySelector('.collar path').setAttribute('stroke', collar);
	const de = (clase) => copia.querySelector(`.${clase}`).outerHTML;
	for (const oculta of ['parpados', 'ojos-felices', 'boca-abierta', 'lengua', 'bigotes'])
		copia.querySelector(`.${oculta}`).remove();
	return {
		cuerpo: de('cuerpo'),
		cabeza: de('cabeza'),
		contorno: getComputedStyle(document.documentElement).getPropertyValue('--color-miga-contorno')
	};
}, COLLAR);

// La galleta es la que Miga se come en la aplicación, más grande: en chico
// es lo que dice que esto es de cocina.
const galleta = `
	<circle cx="58" cy="72.5" r="13" fill="#c98d4e" stroke="${partes.contorno}" stroke-width="1.8"/>
	<g fill="#5b3517"><circle cx="52" cy="69" r="2.4"/><circle cx="61.5" cy="66.8" r="2.2"/>
	<circle cx="58.5" cy="74.5" r="2.5"/><circle cx="65.8" cy="74" r="2.2"/><circle cx="51.5" cy="78" r="2.1"/></g>
	<g fill="${CLARO}" stroke="${partes.contorno}" stroke-width="1.8">
	<ellipse cx="44" cy="73" rx="5.2" ry="6"/><ellipse cx="72" cy="73" rx="5.2" ry="6"/></g>`;
const bigotes = `<path d="M40 48.4 27 46 M40.4 51.4 28.5 54.4 M76 48.4 89 46 M75.6 51.4 87.5 54.4"
	fill="none" stroke="${CLARO}" stroke-width="2" stroke-linecap="round"/>`;
const dibujo = `${bigotes}<g transform="translate(58 58) scale(1.22 1.35) translate(-58 -58)">${partes.cuerpo}</g>${partes.cabeza}${galleta}`;
const silueta = `
	<mask id="huecos"><rect x="-100" y="-100" width="400" height="400" fill="#fff"/>
	<g fill="#000"><ellipse cx="48.5" cy="39" rx="4.6" ry="5.8"/><ellipse cx="67.5" cy="39" rx="4.6" ry="5.8"/>
	<path d="M54 45.6 Q58 44.4 62 45.6 Q60.6 50 58 50.6 Q55.4 50 54 45.6Z"/></g>
	<path d="M52.5 21 52 27.5 M58 19 58 28 M63.5 21 64 27.5" stroke="#000" stroke-width="2.8" stroke-linecap="round"/></mask>
	<g mask="url(#huecos)" fill="#fff" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
	<path d="M39.5 28 Q37 14 40.5 11.5 Q46 12.5 54 20Z M76.5 28 Q79 14 75.5 11.5 Q70 12.5 62 20Z"/>
	<ellipse cx="58" cy="38.5" rx="22.5" ry="20"/>
	<path d="M33.5 47.8 26 46.4 M34.5 52.4 27.5 54.4 M82.5 47.8 90 46.4 M81.5 52.4 88.5 54.4" fill="none" stroke-width="2.6"/></g>`;

async function pintar(
	lado,
	contenido,
	{ cx = CENTRO.x, cy = CENTRO.y, radio = RADIO, fondo = '', borde = '0' } = {}
) {
	const p = await navegador.newPage({ viewport: { width: lado, height: lado } });
	await p.setContent(`<body style="margin:0;background:transparent"><div style="width:${lado}px;height:${lado}px;
		overflow:hidden;border-radius:${borde};${fondo ? `background:${fondo}` : ''}">
		<svg xmlns="http://www.w3.org/2000/svg" style="display:block" width="${lado}" height="${lado}"
		viewBox="${cx - radio} ${cy - radio} ${radio * 2} ${radio * 2}">${contenido}</svg></div></body>`);
	const png = await p.screenshot({ omitBackground: true });
	await p.close();
	return png;
}
const guardar = (ruta, datos) => {
	const completa = join(salida, ruta);
	mkdirSync(join(completa, '..'), { recursive: true });
	writeFileSync(completa, datos);
};

const RES = 'empaque/icono/res';
const SILUETA = { cx: 58, cy: 35 };
await Promise.all(
	Object.entries(DENSIDADES).map(async ([densidad, f]) => {
		const mipmap = `${RES}/mipmap-${densidad}`;
		guardar(
			`${mipmap}/ic_launcher.png`,
			await pintar(48 * f, dibujo, { fondo: FONDO, borde: '22%' })
		);
		guardar(
			`${mipmap}/ic_launcher_round.png`,
			await pintar(48 * f, dibujo, { fondo: FONDO, borde: '50%' })
		);
		guardar(
			`${mipmap}/ic_launcher_foreground.png`,
			await pintar(108 * f, dibujo, { radio: RADIO * 1.5 })
		);
		guardar(
			`${mipmap}/ic_launcher_monochrome.png`,
			await pintar(108 * f, silueta, { ...SILUETA, radio: RADIO * 1.5 })
		);
		guardar(
			`${RES}/drawable-${densidad}/ic_stat_miga.png`,
			await pintar(24 * f, silueta, { ...SILUETA, radio: 33 })
		);
	})
);
const adaptable = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`;
guardar(`${RES}/mipmap-anydpi-v26/ic_launcher.xml`, adaptable);
guardar(`${RES}/mipmap-anydpi-v26/ic_launcher_round.xml`, adaptable);
guardar(
	`${RES}/values/ic_launcher_background.xml`,
	`<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${FONDO}</color>
</resources>
`
);
guardar('static/iconos/icono-192.png', await pintar(192, dibujo, { fondo: FONDO, borde: '22%' }));
guardar('static/iconos/icono-512.png', await pintar(512, dibujo, { fondo: FONDO, borde: '22%' }));
guardar(
	'static/iconos/icono-enmascarable-512.png',
	await pintar(512, dibujo, { fondo: FONDO, radio: RADIO * 1.2 })
);
await navegador.close();
console.log(`Ícono armado en ${salida === '.' ? 'empaque/icono/res y static/iconos' : salida}.`);
