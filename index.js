/**
 * VanillaFetcher
 * A <2KB zero-dependency HTTP wrapper focused on network resilience and efficiency.
 * @author Ares AMF
 */

class VanillaFetcher {
  constructor(config = {}) {
    this.retries = config.retries || 3;
    this.backoffDelay = config.backoffDelay || 1000; // 1 second start
    this.cacheTTL = config.cacheTTL || 1000 * 60 * 5; // 5 minutes default
    this.enableCache = config.enableCache ?? true;
    
    // Detección automática de "Network Saver Mode" del navegador
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    this.isSaverMode = config.forceSaverMode || (conn ? conn.saveData : false);
  }

  /**
   * Genera un hash simple para la clave de caché
   */
  _getCacheKey(url) {
    return `vf_${url.replace(/[^a-z0-9]/gi, '_').toLowerCase()}`;
  }

  /**
   * Mecanismo de espera asíncrona
   */
  _wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Recupera datos del LocalStorage validando su expiración
   */
  _getFromCache(key) {
    const item = localStorage.getItem(key);
    if (!item) return null;

    try {
      const parsed = JSON.parse(item);
      if (Date.now() > parsed.expiry) {
        localStorage.removeItem(key); // Limpieza automática (Self-cleaning)
        return null;
      }
      return parsed.data;
    } catch (e) {
      return null;
    }
  }

  /**
   * Core request method con lógica de reintentos recursiva
   */
  async get(url, options = {}, attempt = 1) {
    // 1. Optimización: Modo Ahorro
    // Si estamos en modo ahorro, inyectamos headers o modificamos la URL
    if (this.isSaverMode) {
      // Opción A: Cabecera estándar
      if (!options.headers) options.headers = {};
      options.headers['Save-Data'] = 'on';
      
      // Opción B: Query Param para APIs que soporten calidad dinámica
      const separator = url.includes('?') ? '&' : '?';
      url = `${url}${separator}quality=eco`;
    }

    // 2. Estrategia de Caché: "Stale-while-revalidate" simplificado
    const cacheKey = this._getCacheKey(url);
    if (this.enableCache) {
      const cached = this._getFromCache(cacheKey);
      if (cached) {
        console.log(`[FastFetch] Cache Hit: ${url}`);
        return cached;
      }
    }

    try {
      const response = await fetch(url, options);

      if (!response.ok) {
        // Solo reintentamos errores 5xx (Servidor) o fallos de red, no 4xx (Cliente)
        if (response.status >= 500) throw new Error(`Server Error ${response.status}`);
        return response.json(); // Retornamos error 4xx sin reintentar
      }

      const data = await response.json();

      // Guardar en caché si fue exitoso
      if (this.enableCache) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify({
            data: data,
            expiry: Date.now() + this.cacheTTL
          }));
        } catch (e) {
          console.warn('LocalStorage Full - Cache skipped');
        }
      }

      return data;

    } catch (error) {
      // 3. Lógica de Exponential Backoff
      if (attempt <= this.retries) {
        const delay = this.backoffDelay * Math.pow(2, attempt - 1);
        console.warn(`[FastFetch] Retry ${attempt}/${this.retries} for ${url} in ${delay}ms...`);
        
        await this._wait(delay);
        return this.get(url, options, attempt + 1); // Recursión
      }

      console.error(`[FastFetch] Failed after ${this.retries} attempts.`);
      throw error;
    }
  }

  // Método utilitario para limpiar solo nuestra caché
  clearCache() {
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith('vf_')) localStorage.removeItem(key);
    });
  }
}

// Exportación para entornos modernos
export default VanillaFetcher;