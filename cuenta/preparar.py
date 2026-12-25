#!/usr/bin/env python3
"""Prepara la carpeta que se publica como página de la cuenta.

    python3 cuenta/preparar.py CARPETA [juego.html]

Deja index.html (con la versión y el tamaño del juego puestos), nube.js, juego.txt (el mismo index.html del juego) y las letras.
"""
import base64, hashlib, pathlib, re, sys

AQUI = pathlib.Path(__file__).resolve().parent
salida = pathlib.Path(sys.argv[1])
juego = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else AQUI.parent / 'index.html').read_bytes()
salida.mkdir(parents=True, exist_ok=True)

pagina = (AQUI / 'index.html').read_text('utf8')
for hueco, valor in (('{{VERSION}}', hashlib.sha256(juego).hexdigest()[:12]), ('{{BYTES}}', str(len(juego)))):
    assert pagina.count(hueco) == 1, hueco
    pagina = pagina.replace(hueco, valor)
(salida / 'index.html').write_text(pagina, 'utf8')
(salida / 'nube.js').write_bytes((AQUI / 'nube.js').read_bytes())
(salida / 'juego.txt').write_bytes(juego)

texto = juego.decode('utf8')
for archivo, familia, peso in (('titulo', 'Bebas Neue', 400), ('texto', 'Barlow', 500), ('boton', 'Barlow Condensed', 600)):
    m = re.search(r"@font-face\{font-family:'%s';font-style:normal;font-weight:%d;[^}]*?base64,([A-Za-z0-9+/=]+)" % (familia, peso), texto)
    (salida / (archivo + '.woff2')).write_bytes(base64.b64decode(m.group(1)))
for f in sorted(salida.iterdir()):
    print(f'{f.stat().st_size:>10,}  {f.name}')
