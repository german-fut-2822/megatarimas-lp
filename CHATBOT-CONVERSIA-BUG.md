# Bug: el chatbot de Conversia se traba al responder

## Resumen

En este repo (`megatarimas-lp`), al escribir un mensaje en el chatbot flotante de
Conversia, el widget se queda trabado mostrando el indicador de "escribiendo..."
(los puntos suspensivos) y nunca entrega la respuesta. Se reprodujo en local
(`astro dev`, `http://localhost:4321`).

En `smr-lp` (otro sitio del mismo cliente/stack, con el mismo proveedor
Conversia), el chatbot responde correctamente en las mismas condiciones
(mismo entorno local, mismo flujo de prueba). Este documento junta evidencia
de ambos repos para que Codex determine la causa raíz y, si aplica, la
corrección.

## Cómo se reprodujo

1. `astro dev --background` en `megatarimas-lp`, abrir `http://localhost:4321`.
2. Abrir el widget de chat (burbuja azul abajo a la derecha).
3. Escribir cualquier mensaje libre (ej. "Tarimas para embalaje internacional")
   y enviarlo (Enter).
4. El mensaje del usuario aparece en el hilo, pero el bot se queda con "..."
   para siempre. No hay timeout ni mensaje de error visible para el usuario.

## Evidencia: consola del navegador (megatarimas-lp)

Al enviar el mensaje, la consola muestra:

```
[log] cargando pusher...
[log] chatbot_conversia_token {accept: , alt: , autocomplete: , defaultChecked: false, checked: false, …}
[error] Failed to load resource: the server responded with a status of 400 ()
[error] Uncaught TypeError: Cannot read properties of undefined (reading 'conversacion')
```

Lectura de esto:

- El bot usa Pusher (websockets) para la mensajería en vivo.
- El script de Conversia manda la petición del mensaje a su backend, que
  responde **400 (Bad Request)**.
- El propio script de Conversia (minificado, cargado desde
  `https://conversia.com.mx/assets/js/chatbot.js`, fuera de este repo) no
  maneja ese error: intenta leer `respuesta.algo.conversacion` de un objeto
  `undefined` y truena con `TypeError`.
- Como la excepción corta la ejecución antes de quitar el indicador de
  "escribiendo...", la UI del chat queda congelada para siempre. El usuario
  nunca ve un error, solo el chat "pensando" sin fin.

No se pudo capturar el request/response exacto (cuerpo, headers) porque la
herramienta de inspección de red del navegador usado para la prueba no
registra las llamadas cross-origin que dispara el script de Conversia; solo
quedó constancia vía `console`.

## Snippet de integración en este repo

[`src/layouts/Layout.astro:88-99`](src/layouts/Layout.astro#L88-L99):

```astro
<!-- Chatbot de Conversia: necesita document.body y el id "chatbot-js" para ubicar sus recursos -->
<script is:inline src="https://conversia.com.mx/assets/js/chatbot.js" id="chatbot-js"></script>
<script is:inline>
  (function () {
    const CONVERSIA_KEY = 'yBEyHmlRmEspP';

    CHATKODEX.init({
      host: window.location.host,
      key: CONVERSIA_KEY,
    });
  })();
</script>
```

- `host` viaja como `window.location.host`, que en dev es `localhost:4321` y
  en producción sería `www.megatarimas.mx` (`astro.config.mjs` declara
  `site: 'https://www.megatarimas.mx'`).
- `key` es un literal fijo `'yBEyHmlRmEspP'`, propio de este sitio en el
  panel de Conversia.
- No hay ningún otro uso de Conversia en el repo (se verificó con
  `grep -rn "conversia" src/`): no hay captura de leads del formulario de
  cotización hacia Conversia, solo el widget de chat.

## Repo de referencia que SÍ funciona: `smr-lp`

Ruta local: `/Users/german/Documents/smr-lp` (otro sitio Astro del mismo
cliente, dominio de producción `supermaterialesregiomontanos.com`).

### Prueba de control

Se levantó `astro dev --background` en `smr-lp` (`http://localhost:4322`) y
se repitió exactamente el mismo flujo: abrir el chat, mandar un mensaje libre
("Necesito cotizar grava y arena"), esperar respuesta, y **volver a mandar el
mismo mensaje** (para descartar que el 400 de megatarimas-lp fuera por
mensaje duplicado). En ambos casos el bot respondió con normalidad
("¿Cuál es tu nombre?", luego "¿Podrías compartirnos tu número de teléfono
completo?"), sin ningún error en consola más allá de los mismos logs
informativos (`cargando pusher...`, `chatbot_conversia_token ...`) que también
aparecen en megatarimas-lp antes de que todo truene.

Esto descarta que el problema sea "Conversia no funciona en `localhost`" o
"Conversia no tolera mensajes repetidos": bajo las mismas condiciones de
entorno, `smr-lp` nunca lanzó el 400 ni el `TypeError`.

### Snippet de integración en `smr-lp`

[`src/layouts/Layout.astro:62-69`](/Users/german/Documents/smr-lp/src/layouts/Layout.astro#L62-L69):

```astro
<!-- Chatbot de Conversia: necesita document.body y el id "chatbot-js" para ubicar sus recursos -->
<script is:inline src="https://conversia.com.mx/assets/js/chatbot.js" id="chatbot-js"></script>
<script define:vars={{ CONVERSIA_KEY }}>
  CHATKODEX.init({
    host: window.location.host,
    key: CONVERSIA_KEY,
  });
</script>
```

`CONVERSIA_KEY` viene de [`src/consts.ts:16-21`](/Users/german/Documents/smr-lp/src/consts.ts#L16-L21):

```ts
export const WA_STORAGE_KEY = 'smr-wa-url';
// Conversia: la key del canal es pública por diseño (la usan el chatbot y el registro de leads del formulario)
export const CONVERSIA_KEY = 'ntTNpQviDH41G';
export const CONVERSIA_LEADS_URL = `https://conversia.com.mx/api/save-web-form/${CONVERSIA_KEY}`;
// Campaña de Conversia donde entran los leads del formulario; mientras sea null no se envían
export const CONVERSIA_CAMPANA_ID: number | null = 228;
```

Además, `smr-lp` usa esa misma key para mandar los leads del formulario de
cotización directo a la API de Conversia (no solo el widget de chat), en
[`src/pages/index.astro:422-455`](/Users/german/Documents/smr-lp/src/pages/index.astro#L422-L455):

```js
// Registra el lead en Conversia aunque el visitante no llegue a mandar el WhatsApp.
// Va como form-urlencoded (petición simple, sin preflight CORS) y con keepalive para que termine aunque la página cambie a /gracias.
function saveLead(data, tipoCliente) {
  if (!CONVERSIA_CAMPANA_ID) return;
  const info = {
    nombre: data.get('nombre'),
    tipo_cliente: tipoCliente,
    ubicacion: data.get('ubicacion'),
    telefono: data.get('telefono'),
    email: data.get('correo'),
    materiales: data.get('materiales'),
    medidas: data.get('medidas'),
  };
  const body = new URLSearchParams({ campana_id: CONVERSIA_CAMPANA_ID });
  Object.entries(info).forEach(([k, v]) => v && body.append(`info[${k}]`, v));
  try {
    Object.entries(JSON.parse(sessionStorage.getItem(UTM_STORAGE_KEY)) || {}).forEach(([k, v]) => body.append(k, v));
  } catch {}
  fetch(CONVERSIA_LEADS_URL, { method: 'POST', body, keepalive: true, headers: { Accept: 'application/json' } }).catch(() => {});
}
```

Esto confirma que la key de `smr-lp` sí tiene, del lado de Conversia, una
campaña (`campana_id: 228`) activa y correctamente asociada. No hay forma de
confirmar desde el código si la key de `megatarimas-lp`
(`yBEyHmlRmEspP`) tiene algo equivalente configurado en el panel de
Conversia.

## Otros repos hermanos que también usan Conversia (mismo patrón de init)

Para contexto, estos repos usan exactamente el mismo patrón
`CHATKODEX.init({ host: window.location.host, key: '...' })`, cada uno con su
propia key, y no se probaron en vivo para este reporte:

- `/Users/german/Documents/fmp-racks-sitio/famaper-lp/src/layouts/Layout.astro` (key `ML3vf2EseJNoW`)
- `/Users/german/Documents/fmp-racks-sitio/fmp-racks/sitio/src/layouts/Base.astro` (key `uyLGvQiqAPkfD`, comentario: "mismo snippet y key que producción")
- `/Users/german/Documents/Famaper/resources/views/master.blade.php` (Laravel, producción; key `uyLGvQiqAPkfD`, misma que la anterior)
- `/Users/german/Documents/Anaerobia/anaerobia/src/layouts/Layout.astro` (key `JQ5ChCTTl8wgz`)

## Diferencias detectadas entre `megatarimas-lp` y `smr-lp`

1. **Forma de inyectar la key**: `megatarimas-lp` usa un IIFE con un literal
   `const CONVERSIA_KEY = '...'` dentro de un `<script is:inline>`; `smr-lp`
   usa `<script define:vars={{ CONVERSIA_KEY }}>` para inyectar la constante
   desde `consts.ts`. Funcionalmente deberían producir el mismo JS en el
   navegador (una variable con el string de la key); no parece ser la causa,
   pero se documenta por si Codex encuentra algo relevante en cómo Astro
   serializa `define:vars` vs. un literal a mano.
2. **Alcance de la integración con Conversia**: `smr-lp` también usa la key
   para mandar leads del formulario directo a la API de Conversia
   (`/api/save-web-form/{key}`) con un `campana_id` fijo. `megatarimas-lp`
   **no** tiene ninguna integración de formulario con Conversia, solo el
   widget de chat.
3. **Keys y dominios distintos**: cada sitio tiene su propia key, atada
   (se asume) a su propio dominio de producción en el panel de Conversia.
   No hay visibilidad desde el código de cómo está configurada cada key del
   lado de Conversia (flujo del bot, campaña asociada, dominios permitidos,
   etc.).

## Lo que esto descarta

- No es un problema de `localhost` / entorno de desarrollo en general:
  `smr-lp` funciona bien en `localhost:4322` bajo las mismas condiciones.
- No es un problema de mensajes duplicados/repetidos.
- No es (aparentemente) un problema del snippet de inicialización en sí:
  es casi idéntico entre ambos repos.
- **No es un problema de que la key deba ir en una variable de entorno de
  Vercel en vez de estar hardcodeada.** Dos razones:
  1. La key es pública por diseño (viaja en el HTML/JS que ve cualquier
     visitante); no es un secreto que haya que sacar del código fuente por
     seguridad. El propio comentario en `smr-lp/src/consts.ts:17` lo dice:
     *"la key del canal es pública por diseño"*.
  2. Este sitio es `output: 'static'` ([astro.config.mjs](astro.config.mjs)),
     así que Astro inyecta cualquier valor (literal o `import.meta.env.*`) en
     el HTML en tiempo de build. Un `.env` en Vercel produciría exactamente
     el mismo HTML final que el literal actual; no hay ninguna diferencia en
     runtime. La reproducción del error se hizo con la key tal como está hoy
     en el código (`yBEyHmlRmEspP`, hardcodeada), así que el fallo no es por
     "falta de configurar la key", es que esa key específica falla contra el
     backend de Conversia.

## Lo que sí podría estar relacionado con el dominio de deploy (no con `.env`)

El snippet manda `host: window.location.host`, es decir, el dominio real
desde el que el navegador carga la página en ese momento. Si en el panel de
Conversia la key `yBEyHmlRmEspP` solo tiene whitelisteado
`www.megatarimas.mx` (el valor de `site` en `astro.config.mjs`) y el sitio se
sirve, por ejemplo, desde una URL de preview de Vercel
(`*.vercel.app`) o desde `megatarimas.mx` sin el `www`, el backend podría
rechazar la petición por host no reconocido. Esto es una hipótesis razonable
y **sí vale la pena que Codex la verifique** (comparando el dominio real de
producción/preview contra lo dado de alta en Conversia), pero es un tema de
qué dominio sirve el sitio, no de dónde vive la key en el código ni de
variables de entorno.

## Lo que falta investigar / tarea para Codex

1. Confirmar si la key `yBEyHmlRmEspP` (megatarimas-lp) tiene en el panel de
   Conversia un bot/flujo de conversación y una campaña correctamente
   configurados y activos, igual que la key de `smr-lp`
   (`ntTNpQviDH41G`, campaña `228`). Esto no se puede verificar desde el
   código; requiere acceso al panel de Conversia o a su soporte.
2. Confirmar qué dominio(s) tiene whitelisteados esa key en el panel de
   Conversia, y compararlo contra el dominio real desde el que Vercel sirve
   el sitio (producción y, si aplica, previews).
3. Si es posible inspeccionar el request real que falla (DevTools nativo del
   navegador, no las herramientas de este entorno), capturar el payload
   exacto que se manda al endpoint que responde 400, para compararlo con uno
   exitoso de `smr-lp` y ver qué campo falta o viene mal.
4. Evaluar si vale la pena, como mitigación (no arregla el backend de
   Conversia pero evita que la excepción tumbe la UI), envolver la
   inicialización o parchear el manejo de errores — aunque el script de
   Conversia es externo y minificado, así que cualquier "fix" de este lado
   sería un workaround, no una corrección real.
5. Reportar a soporte de Conversia el error exacto
   (`400` + `Cannot read properties of undefined (reading 'conversacion')`)
   junto con la key afectada, para que revisen su configuración y el manejo
   de errores de su propio script.

## Confirmación: causa raíz (2026-12-10)

Se reprodujo el bug en producción (`https://megatarimas-lp.vercel.app`), con
la key vigente en ese momento (`vdbKjSYIffhR7`, rotada desde `yBEyHmlRmEspP`
el mismo día — la rotación de key **no** arregló el problema). Se capturó en
DevTools nativo el payload y la respuesta exactos de la petición que falla:

**Request** — `POST https://conversia.com.mx/api/enviar-mensaje-chatbot`

```json
{
  "mensaje": "ssss",
  "sender_id": "Z2aD2cIxpgE80EugYRxT",
  "sender_name": "user",
  "date": "2026-12-10 15:48",
  "key": "vdbKjSYIffhR7",
  "token": "Z2aD2cIxpgE80EugYRxT",
  "utm_campaign": "",
  "utm_content": "",
  "utm_id": "",
  "utm_medium": "",
  "utm_source": "",
  "utm_term": ""
}
```

**Response** — `400 Bad Request`

```json
{
    "status": false,
    "message": "Ocurrió un error al enviar el mensaje",
    "details": {
        "error": "Undefined array key 0",
        "line": "/home/conversia/public_html/vendor/laravel/framework/src/Illuminate/Collections/Collection.php : 1792"
    }
}
```

Lectura: el backend de Conversia (Laravel) intenta leer el primer elemento
(`[0]`) de una colección que llega vacía al procesar el mensaje — típicamente
"el siguiente paso del flujo de conversación" o "la primera respuesta
configurada" para esa key. Esto coincide con la hipótesis del punto 1: **la
key de este sitio no tiene un bot/flujo de conversación configurado** en el
panel de Conversia, a diferencia de `smr-lp` (`campana_id: 228`, flujo
activo). El request en sí está bien formado (headers de CORS correctos,
sin rate-limit, dominio `origin` correcto); el 400 es enteramente un error
del lado de su backend, no de este repo.

**Siguiente paso real**: contactar a soporte de Conversia con este JSON de
error completo y la key `vdbKjSYIffhR7`, pidiendo que configuren/activen el
flujo de conversación del bot para ese canal (no hay nada que corregir desde
el código de este repo).
