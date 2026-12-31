<p align="center">
  <img src="build/icon.png" width="160" alt="FMS CEO">
</p>

<h1 align="center">FMS CEO</h1>
<p align="center"><b>Sé el CEO de la FMS.</b> Un manager de batallas de freestyle al estilo Football Manager.<br>
Juego de fans · gratuito · sin ánimo de lucro · funciona sin internet</p>

> **Versión modificada.** El juego original es de [MedsterRM](https://github.com/MedsterRM/FMS_CEO) (versión 1.2.4). Los enlaces de descarga y contacto de abajo son los del original.

---

## 🎮 Descargar y jugar

### Windows
1. Ve a **[Releases](../../releases)** y descarga **`FMS_CEO.exe`**.
2. Haz doble clic. No hace falta instalar nada (la primera vez tarda unos segundos en abrirse).

> ⚠️ Como el juego no está firmado digitalmente, Windows puede mostrar *"Windows protegió su PC"*.
> Pulsa **"Más información" → "Ejecutar de todas formas"**.

### Navegador (Windows, Mac, Linux)
Descarga **`index.html`** y ábrelo con Chrome, Edge, Firefox o Safari. Funciona sin internet.

### 📱 Android / iPhone (se juega en horizontal)
1. Abre la web del juego: **https://medsterrm.github.io/FMS_CEO/** (GitHub Pages).
2. **Android (Chrome):** menú ⋮ → **"Instalar aplicación"** (o "Añadir a pantalla de inicio").
   **iPhone (Safari):** botón Compartir → **"Añadir a pantalla de inicio"**.
3. Ábrelo desde el icono: se abre a pantalla completa y en horizontal, como una app. Tras la primera carga funciona sin internet.

> Si tienes el móvil en vertical, el juego te pedirá que lo gires.

👉 **Tutorial paso a paso para iPhone / iPad:** [IOS.md](IOS.md)

### ☁️ La misma partida en todos tus aparatos
La carpeta **`cuenta/`** es una página para publicar el juego en tu cuenta de [Claude](https://claude.ai) como *artifact* privado. Se abre con el mismo enlace en el ordenador, el móvil y la tableta, y las partidas salen como las dejaste.

- Se guarda sola a los pocos segundos de cada cambio: las tres partidas, las fotos que pongas, los competidores que crees, los cambios de nivel y los logros. El botón ☁️ dice cómo va.
- Si una partida avanza en dos aparatos por separado, enseña las dos y eliges. La otra queda de copia de seguridad.
- Con el móvil de pie, el juego sale tumbado.
- Hace falta internet para abrirla. El archivo `index.html` guarda aparte: para pasar una partida, **Exportar** en uno e **Importar** en el otro.

## 💾 Partidas
- La partida se guarda sola.
- Desde el juego puedes **exportar** la partida a un archivo e **importarla** en otro ordenador o navegador.
- En el ⚙️ (arriba a la derecha) puedes **reiniciar el juego** y **añadir tus propios competidores** (nombre, nacionalidad, foto y estilo).
- Puedes **poner o cambiar la foto** de cualquier competidor: en el menú principal, **Competidores → Sin foto**, o con ✏️ Editar en su ficha. Se guarda en ese aparato.

## 🏆 Qué incluye
- **Temporada real 2026/27**: puedes empezar con la liga ya en marcha, con todas sus batallas, jornadas y clasificaciones, o desde cero.
- **15 ligas nacionales**: España, Argentina, México, Chile, Perú, Colombia y Caribe, y ocho más que se pueden abrir (Venezuela, Uruguay, Ecuador, Bolivia, Paraguay, Centroamérica, República Dominicana y Estados Unidos), más la **FMS Internacional** y la **FMS World Series**. Con las 5 estrellas puedes llevarlas todas.
- **808 freestylers** reales, cada uno con su nivel, fama, hype y estilo (Punchline, Ingenio, Métrico, Flow, Showman, Disonante, Teatral, Coherencia, Poético). Los que ya no compiten salen como retirados.
- **Palmarés real** de 124 competiciones: 903 ediciones con todos los campeones que constan, también de las que ya no existen. Y desde que empieza tu partida, cómo queda cada FMS cada temporada.
- **Jornadas en directo** con formato corto y largo (Easy, Hard, Temáticas, Random, Minutos, Deluxe), réplicas y PTB.
- **Urban Roosters** lleva las FMS que no controlas tú: se juegan solas y puedes seguirlas. También abre otras nuevas, por su cuenta o cuando tú digas.
- **Red Bull Batalla** (regionales, nacionales, Torneo de Plazas, Internacional, 5 Vidas y Mundial por Equipos), la **Freestyle World Cup** y más de 50 competiciones (Supremacía MC, Liga Bazooka, DEM, BDM, Gold Battle, Combate Mortal…).
- **Gestión de la empresa**: estrellas, fichajes, salarios, patrocinadores, speakers/hosts, exhibiciones, calendario y visitas.
- **A tu ritmo**: el juego solo se detiene en tus ligas y en los dos Internacionales. Lo demás se juega solo y sale en las noticias, y en Ajustes puedes pedir verlo todo.
- **El juego te ayuda cuanto quieras**: te monta una liga o todas (cartel con gente de casa y de fuera, host, DJ, jurado, patrocinadores y calendario), y puede llevarlas por ti durante la temporada.
- **Modo de simular**: el calendario avanza hasta donde digas, o varias temporadas seguidas, con las clasificaciones y los resultados en directo y un informe al terminar.
- **Hosts, DJs y jurados** de todos los países: 61, 49 y 175.
- **Eventos únicos**: pujas de otras FMS por tus MCs, retiradas, rechazos, bajas, rivalidades, polémicas, edits de Ryker, streamers…
- **Twitter/X dentro del juego**: la comunidad reacciona a los line ups, a los cruces de cada jornada y a los campeones, con más de 180 tuiteros reales y su forma de hablar según el país.

## 🌐 Activar la web en GitHub (para jugar en móvil)
1. En tu repositorio: **Settings → Pages**.
2. En *Branch* elige **`main`** y carpeta **`/ (root)`** → **Save**.
3. En 1-2 minutos el juego estará en `https://medsterrm.github.io/FMS_CEO/`.

## 🤖 App de Android (Android Studio)
El proyecto está en la carpeta **`android/`**. Es una app que abre el juego a pantalla completa y siempre en horizontal, sin internet.

1. Abre **Android Studio → File → Open** y elige la carpeta `android`.
2. Espera a que termine *Gradle sync* (la primera vez descarga cosas, tarda unos minutos).
3. Para probar: conecta el móvil con *Depuración USB* activada y pulsa ▶️ **Run**.
4. Para sacar el APK: **Build → Build App Bundle(s) / APK(s) → Build APK(s)**. Sale en `android/app/build/outputs/apk/debug/app-debug.apk`.

> Si cambias el juego, copia el `index.html` nuevo en `android/app/src/main/assets/index.html` y vuelve a compilar.

## 🛠️ Compilar el .exe tú mismo (opcional)
Necesitas [Node.js](https://nodejs.org/) instalado.

```bash
npm install
npm start           # abre el juego en una ventana
npm run build:win   # genera dist/FMS_CEO.exe
```
> Compílalo desde Windows. En Linux/Mac, `electron-builder` necesita Wine para poner el icono al ejecutable.

## ☁️ Preparar la página de la cuenta (opcional)
```bash
python3 cuenta/preparar.py carpeta        # deja en «carpeta» lo que hay que publicar
node --test cuenta/nube.test.js           # pruebas del guardado
```
La página necesita estas capacidades del *artifact*: `db`, `user`, `downloads` y `ui`. Al cambiar el juego, se prepara otra vez y se publica en el mismo enlace: las partidas siguen ahí.

## 📁 Archivos
| Archivo | Qué es |
|---|---|
| `index.html` | El juego completo (todo incluido en un solo archivo) |
| `main.js` | Ventana de escritorio (Electron) |
| `package.json` | Configuración para compilar el `.exe` |
| `manifest.webmanifest` | Configuración de la app para móvil (pantalla completa, horizontal, icono) |
| `sw.js` | Hace que el juego funcione sin internet en el móvil |
| `cuenta/` | Página para jugar con las partidas guardadas en tu cuenta |
| `build/` | Iconos del juego |
| `android/` | Proyecto de Android Studio (app para móvil) |
| `AVISO_LEGAL.md` | Aviso de juego de fans |

## 🐛 Fallos y sugerencias
Escríbeme por X: **[@MedsterRM](https://x.com/MedsterRM)**. ¡Gracias por jugar!

## ⚖️ Aviso
Proyecto **hecho por fans, gratuito y sin ánimo de lucro**. No está afiliado a FMS, Urban Roosters, Red Bull ni a ninguna de las personas o marcas que aparecen. Todas las marcas e imágenes pertenecen a sus propietarios. Más detalles en [AVISO_LEGAL.md](AVISO_LEGAL.md).
