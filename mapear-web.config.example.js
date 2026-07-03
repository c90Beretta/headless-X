// Configuración de ejemplo para mapear-web.js
// Copia este archivo como mapear-web.config.js y ajusta los valores

module.exports = {
    // URL principal del sitio web a mapear
    targetUrl: 'https://congresoson.gob.mx',

    // URL del API público (si aplica)
    // Este es el API que usa tu sitio web para cargar contenido dinámico
    publicApiUrl: 'https://gestion.api.congresoson.gob.mx',

    // URL del servidor HeadlessX local
    // Debe estar ejecutándose en tu máquina (npm start en el directorio raíz)
    headlessxApi: 'http://localhost:3000',

    // Token de autenticación de HeadlessX
    // Configura esto en el servidor HeadlessX
    authToken: 'your-token-here',

    // Directorio donde se guardarán las capturas
    outputDir: './capturas',

    // Profundidad máxima de exploración (número de niveles de enlaces a seguir)
    maxDepth: 3,

    // Dominios permitidos para mapear
    // Incluye tanto tu sitio web como el API público
    allowedDomains: ['congresoson.gob.mx', 'gestion.api.congresoson.gob.mx'],

    // Patrones de enlaces a excluir
    excludePatterns: [
        'mailto:',
        'tel:',
        'javascript:',
        '.pdf',
        '.jpg',
        '.png',
        '.zip',
        '.doc',
        '.docx',
        '.xls',
        '.xlsx'
    ]
};
