const axios = require('axios');
const fs = require('fs');
const path = require('path');

// Configuracion
const config = {
    targetUrl: 'https://congresoson.gob.mx',
    publicApiUrl: 'https://gestion.api.congresoson.gob.mx',
    headlessxApi: 'http://localhost:3000',
    authToken: 'a9d8cd2877dafd2b5e5cb2d95d579a75aba01a182e36548f63d1df9fa2dc5f48',
    outputDir: './capturas',
    maxDepth: 1,
    allowedDomains: ['congresoson.gob.mx', 'gestion.api.congresoson.gob.mx'],
    excludePatterns: ['mailto:', 'tel:', 'javascript:', '.pdf', '.jpg', '.png', '.zip']
};

if (!fs.existsSync(config.outputDir)) {
    fs.mkdirSync(config.outputDir, { recursive: true });
}

async function descubrirEnlaces(url) {
    try {
        const response = await axios.post(
            `${config.headlessxApi}/api/html`,
            {
                url: url,
                extractLinks: false,
                waitFor: 2000,
                timeout: 30000
            },
            {
                params: {
                    token: config.authToken
                }
            }
        );

        // Extraer todos los enlaces de la página
        const html = response.data.html || response.data;
        const links = [];

        // Buscar enlaces href
        const linkRegex = /href=["']([^"']+)["']/gi;
        let match;
        while ((match = linkRegex.exec(html)) !== null) {
            links.push(match[1]);
        }

        // Buscar URLs del API en el código JavaScript
        const apiRegex = /["'](https?:\/\/[^"'\s]+)["']/gi;
        while ((match = apiRegex.exec(html)) !== null) {
            const urlEncontrada = match[1];
            // Solo agregar si es de los dominios permitidos
            if (config.allowedDomains.some(domain => urlEncontrada.includes(domain))) {
                links.push(urlEncontrada);
            }
        }

        return procesarEnlaces(links, url);
    } catch (error) {
        console.error(`Error descubriendo enlaces en ${url}:`);
        if (error.response) {
            console.error(`  Status: ${error.response.status}`);
            console.error(`  Data: ${error.response.data}`);
        } else if (error.request) {
            console.error('No se recibió respuesta del servidor');
            console.error('Request:', error.request.path);
        } else {
            console.error('Error:', error.message);
        }
        return [];
    }
}

function procesarEnlaces(enlacesBrutos, urlBase) {
    const enlacesProcesados = new Set();

    for (const enlace of enlacesBrutos) {
        // 1. Saltar patrones excluidos
        if (config.excludePatterns.some(pattern => enlace.includes(pattern))) {
            continue;
        }

        // 2. Normalizar URL
        const urlNormalizada = normalizarUrl(enlace, urlBase);

        // 3. Verificar que sea de los dominios permitidos
        if (esMismoDominio(urlNormalizada)) {
            enlacesProcesados.add(urlNormalizada);
        }
    }

    return Array.from(enlacesProcesados);
}

function normalizarUrl(enlace, urlBase) {
    // Si es enlace relativo (/ruta), convertirlo a absoluto
    if (enlace.startsWith('/')) {
        const base = new URL(urlBase);
        return `${base.origin}${enlace}`;
    }

    // Si es relativo sin barra (ruta/pagina)
    if (!enlace.startsWith('http')) {
        const base = new URL(urlBase);
        return new URL(enlace, base.origin).href;
    }

    return enlace;
}

function esMismoDominio(url) {
    try {
        const urlObj = new URL(url);
        // Permitir tanto el sitio web público como el API público
        return config.allowedDomains.some(domain => urlObj.hostname === domain);
    } catch {
        return false;
    }
}

async function mapearSitioCompleto(urlInicial) {
    const visitadas = new Set();
    const mapaSitio = {};
    const porVisitar = [{ url: urlInicial, profundidad: 0 }];

    while (porVisitar.length > 0) {
        const { url, profundidad } = porVisitar.shift();

        // Verificar límites
        if (visitadas.has(url) || profundidad > config.maxDepth) {
            continue;
        }

        visitadas.add(url);
        console.log(`🔍 Explorando [${profundidad}/${config.maxDepth}]: ${url}`);

        // Descubrir enlaces en esta página
        const enlacesEncontrados = await descubrirEnlaces(url);
        mapaSitio[url] = {
            profundidad,
            enlaces: enlacesEncontrados,
            timestamp: new Date().toISOString()
        };

        // Agregar nuevos enlaces a la cola
        for (const enlace of enlacesEncontrados) {
            if (!visitadas.has(enlace)) {
                porVisitar.push({ url: enlace, profundidad: profundidad + 1 });
            }
        }
    }

    return { mapaSitio, total: visitadas.size };
}

async function capturarScreenshot(url, nombreArchivo) {
    try {
        console.log(`📸 Capturando: ${url}`);

        const response = await axios.get(`${config.headlessxApi}/api/screenshot`, {
            params: {
                url: url,
                fullPage: true,
                format: 'png',
                width: 1920,
                height: 1080,
                token: config.authToken
            },
            responseType: 'arraybuffer',
            timeout: 60000 // 60 segundos timeout
        });

        const rutaArchivo = path.join(config.outputDir, nombreArchivo);
        fs.writeFileSync(rutaArchivo, response.data);

        console.log(`✅ Guardado: ${nombreArchivo}`);
        return true;
    } catch (error) {
        console.error(`❌ Error capturando ${url}:`, error.response?.data || error.message);
        return false;
    }
}

async function ejecutarMapeoCompleto() {
    console.log('🚀 Iniciando mapeo completo...');

    // 1. Descubrir todas las URLs
    const { mapaSitio, total } = await mapearSitioCompleto(config.targetUrl);

    console.log(`\n📊 Descubiertas ${total} URLs únicas`);

    // 2. Guardar mapa del sitio
    fs.writeFileSync(path.join(config.outputDir, 'mapa-sitio.json'), JSON.stringify(mapaSitio, null, 2));

    // 3. Capturar screenshots de todas las URLs
    const urlsUnicas = Object.keys(mapaSitio);
    const resultados = [];

    console.log('\n📸 Iniciando captura de screenshots...');

    for (let i = 0; i < urlsUnicas.length; i++) {
        const url = urlsUnicas[i];
        const nombreArchivo = `captura-${i.toString().padStart(4, '0')}-${url.replace(/[^a-z0-9]/gi, '-')}.png`;

        const exito = await capturarScreenshot(url, nombreArchivo);
        resultados.push({ url, archivo: nombreArchivo, exito });

        // Guardar progreso cada 10 capturas
        if (i % 10 === 0 || i === urlsUnicas.length - 1) {
            fs.writeFileSync(
                path.join(config.outputDir, 'progreso.json'),
                JSON.stringify({ total: urlsUnicas.length, completadas: i + 1, resultados }, null, 2)
            );
        }

        // Esperar entre capturas para no sobrecargar
        await new Promise(resolve => setTimeout(resolve, 2000));
    }

    // 4. Generar reporte final
    const exitosas = resultados.filter(r => r.exito).length;
    console.log(`\n🎉 Completado: ${exitosas}/${urlsUnicas.length} capturas exitosas`);

    fs.writeFileSync(
        path.join(config.outputDir, 'reporte-final.json'),
        JSON.stringify(
            {
                fecha: new Date().toISOString(),
                urlBase: config.targetUrl,
                totalUrls: urlsUnicas.length,
                capturasExitosas: exitosas,
                detalles: resultados
            },
            null,
            2
        )
    );
}

// Ejecutar
ejecutarMapeoCompleto().catch(console.error);
