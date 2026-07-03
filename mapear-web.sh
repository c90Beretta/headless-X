#!/bin/bash

# Configuración
TOKEN="tu_token"
API="https://gestion.api.congresoson.gob.mx"
URL_BASE="https://congresoson.gob.mx"
SALIDA="./capturas"

# Crear directorio
mkdir -p $SALIDA

# 1. Obtener página principal y extraer enlaces simples
echo "🔍 Extrayendo enlaces de la página principal..."
curl -s "$URL_BASE" | grep -o 'href="[^"]*"' | cut -d'"' -f2 | sort -u > $SALIDA/enlaces.txt

# 2. Filtrar y normalizar enlaces
echo "🔄 Procesando enlaces..."
cat $SALIDA/enlaces.txt | grep "^/" | while read ruta; do
  echo "${URL_BASE}${ruta}" >> $SALIDA/urls-completas.txt
done

# 3. Tomar screenshots (ejemplo para primeras 5 URLs)
echo "📸 Capturando screenshots..."
head -5 $SALIDA/urls-completas.txt | while read url; do
  nombre=$(echo $url | sed 's|https://||g' | tr '/' '-').png
  echo "Capturando: $url"
  
  curl -X POST "$API/screenshot?token=$TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"url\":\"$url\",\"fullPage\":true}" \
    --output "$SALIDA/$nombre"
  
  sleep 2
done

echo "✅ Completado! Revisa la carpeta $SALIDA"