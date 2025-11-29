### Vanilla Fetcher: Resilient HTTP Client
> *< 2KB Gzipped | Zero-Dependencies | Offline-First Strategy*

Una capa de abstracción ligera sobre la API fetch nativa, diseñada para aplicaciones que operan en condiciones de red inestables o entornos de recursos limitados.

### Filosofía
La mayoría de los desarrolladores instalan Axios (y sus dependencias) para tareas simples. Vanilla Fetcher demuestra que con el conocimiento adecuado del estándar ES6+ y el protocolo HTTP, se puede construir un cliente robusto, con caché y reintentos, sin inflar el bundle final de la aplicación.

### Ingeniería Interna
Este no es solo un wrapper de fetch. Es una implementación de patrones de diseño de resiliencia:

1. Exponential Backoff (Algoritmo de Reintentos)
En lugar de saturar el servidor con reintentos inmediatos cuando falla la red, implementa una espera exponencial: Wait Time = Base Delay * 2^(attempt - 1)

Intento 1: Falla → Espera 1s

Intento 2: Falla → Espera 2s

Intento 3: Falla → Espera 4s Esto previene el problema de "Thundering Herd" en el servidor y da tiempo a la red del cliente para recuperarse.

2. Network Awareness & Data Saver
Utiliza la Network Information API (navigator.connection) para detectar automáticamente si el usuario tiene activado el modo de ahorro de datos en su SO o navegador.

Si saveData === true, la librería inyecta automáticamente el header Save-Data: on y anexa ?quality=eco a las peticiones GET, permitiendo al backend servir respuestas optimizadas.

3. Smart Caching (Self-Cleaning)
Implementa un caché en localStorage con TTL (Time To Live) forzado. A diferencia de un caché ingenuo, este verifica la marca de tiempo en cada lectura y elimina automáticamente las entradas expiradas para evitar fugas de memoria en el almacenamiento local.

### Uso

import VanillaFetcher from './index.js';

// Inicialización con configuración de robustez
const client = new VanillaFetcher({
    retries: 3,             // Reintentar hasta 3 veces
    backoffDelay: 500,      // Iniciar espera en 500ms
    cacheTTL: 1000 * 60,    // Cache por 1 minuto
    forceSaverMode: false   // Auto-detectar del navegador
});

// Ejecución
async function loadData() {
    try {
        // Si la red falla, reintentará automáticamente.
        // Si ya se pidió hace < 1 min, devolverá desde caché instantáneamente.
        const user = await client.get('https://api.example.com/user/123');
        console.log(user);
    } catch (err) {
        console.error("Red no disponible definitivamente");
    }
}

Ares AMF Arquitecto de Software