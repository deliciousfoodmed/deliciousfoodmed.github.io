"""Recorta a cuadrado y comprime las fotos de una carpeta, sin cambiarles el nombre.

Uso: python fotos.py img/productos
Las fotos que ya están bien no se tocan: se puede ejecutar las veces que haga falta.
"""
import io
import sys
from pathlib import Path

from PIL import Image, ImageOps

LADO = 900             # píxeles; suficiente para verse nítida en cualquier celular
PESO_MAXIMO = 200_000  # bytes
FORMATOS = {'.jpg': 'JPEG', '.jpeg': 'JPEG', '.png': 'PNG', '.webp': 'WEBP'}
# Intentos, del mejor al más liviano: (tamaño, calidad)
INTENTOS = [(LADO, 82), (LADO, 74), (LADO, 64), (700, 64), (500, 60), (350, 50)]


def esta_lista(foto, peso):
    girada = foto.getexif().get(0x0112, 1) != 1
    return foto.width == foto.height <= LADO and peso <= PESO_MAXIMO and not girada


def guardar(foto, formato, calidad):
    salida = io.BytesIO()
    if formato == 'PNG':
        foto.quantize(256).save(salida, 'PNG', optimize=True)
    else:
        foto.save(salida, formato, quality=calidad, optimize=True, progressive=True, method=6)
    return salida.getvalue()


def comprimir(ruta):
    """Devuelve los bytes de la foto lista, o None si no hay nada que hacer."""
    original = ruta.read_bytes()
    with Image.open(io.BytesIO(original)) as foto:
        if esta_lista(foto, len(original)):
            return None
        foto = ImageOps.exif_transpose(foto)  # Endereza las fotos tomadas con el celular de lado
        transparente = foto.has_transparency_data
        foto = foto.convert('RGBA' if transparente else 'RGB')

    formato = FORMATOS[ruta.suffix.lower()]
    if transparente:  # Fondo blanco: el JPEG no admite transparencia
        fondo = Image.new('RGBA', foto.size, 'white')
        foto = Image.alpha_composite(fondo, foto).convert('RGB')

    for tamano, calidad in INTENTOS:
        lado = min(tamano, *foto.size)
        datos = guardar(ImageOps.fit(foto, (lado, lado), Image.Resampling.LANCZOS), formato, calidad)
        if len(datos) <= PESO_MAXIMO:
            break
    return datos


def main(carpeta):
    for ruta in sorted(Path(carpeta).rglob('*')):
        if ruta.is_symlink() or not ruta.is_file() or ruta.suffix.lower() not in FORMATOS:
            continue
        antes = ruta.stat().st_size
        try:
            datos = comprimir(ruta)
        except Exception as error:  # Una foto dañada no debe impedir que se procesen las demás
            print(f'::warning file={ruta}::No se pudo procesar la foto: {error}')
            continue
        if datos:
            ruta.write_bytes(datos)
            print(f'{ruta}: {antes // 1024} KB -> {len(datos) // 1024} KB')


if __name__ == '__main__':
    main(sys.argv[1])
