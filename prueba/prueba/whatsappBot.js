const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const chokidar = require('chokidar');

// === CONFIGURACIÓN ===
const carpetasYGrupos = {
  'C:/Users/OS/OneDrive - AGRICOLA VIÑA VIEJA VIÑA STA ISABEL SAC/Escritorio/ARCHIVOS GRUPOS/REPORTES GENERALES': 'REPORTES VIÑA VIEJA',
  'C:/Users/OS/OneDrive - AGRICOLA VIÑA VIEJA VIÑA STA ISABEL SAC/Escritorio/ARCHIVOS GRUPOS/REPORTES DE COBRANZAS': 'Comité de Cobranza',
  'C:/Users/OS/OneDrive - AGRICOLA VIÑA VIEJA VIÑA STA ISABEL SAC/Escritorio/ARCHIVOS GRUPOS/REPORTES DE DESPACHO': 'Viña Vieja'
};

// === FUNCIÓN PARA OBTENER EL ÚLTIMO ARCHIVO ===
function obtenerUltimoArchivo(carpeta) {
  const archivos = fs.readdirSync(carpeta);
  const archivosOrdenados = archivos.map(archivo => ({
    archivo,
    tiempo: fs.statSync(path.join(carpeta, archivo)).mtime.getTime()
  })).sort((a, b) => b.tiempo - a.tiempo);

  return archivosOrdenados[0];  // Devuelve el archivo más reciente
}

// === FUNCION PERSONALIZADA PARA ESPERAR ===
function esperar(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// === FUNCIÓN PARA ABRIR WHATSAPP WEB Y ENVIAR EL ARCHIVO ===
async function enviarArchivoWhatsApp(carpeta, nombreGrupo) {
  try {
    const ultimoArchivo = obtenerUltimoArchivo(carpeta);
    if (!ultimoArchivo) {
      console.log(`⚠️ No se encontraron archivos en ${carpeta}`);
      return;
    }

    const rutaArchivo = path.join(carpeta, ultimoArchivo.archivo);
    console.log(`Enviando archivo: ${ultimoArchivo.archivo} al grupo "${nombreGrupo}"`);

    // Iniciar el navegador
    const browser = await puppeteer.launch({ headless: false });  // Cambié a headless: false para ver la interfaz
    const page = await browser.newPage();

    // Abrir WhatsApp Web
    await page.goto('https://web.whatsapp.com/');
    console.log("🔵 Abriendo WhatsApp Web...");

    // Esperar más tiempo para que WhatsApp Web cargue completamente
    await esperar(90000);  // Aumentamos el tiempo a 90 segundos

    // Buscar el grupo
    const searchSelector = 'input[title="Buscar o iniciar chat"]';  // Cambié el selector a uno más genérico
    await page.waitForSelector(searchSelector, { timeout: 90000 });  // Esperar hasta 90 segundos
    await page.type(searchSelector, nombreGrupo);
    await esperar(1000);  // Reemplazamos waitForTimeout con nuestra función esperar
    await page.keyboard.press('Enter');

    // Esperar a que se abra el chat
    await esperar(3000);  // Reemplazamos waitForTimeout con nuestra función esperar

    // Verificar si estamos en el grupo correcto
    await page.waitForSelector('span[title="Adjuntar"]', { timeout: 15000 });  // Esperamos que el botón "+" para adjuntar esté disponible
    console.log("✅ Grupo abierto correctamente.");

    // Adjuntar el archivo
    const attachButtonSelector = 'span[data-icon="clip"]';
    await page.waitForSelector(attachButtonSelector);
    await page.click(attachButtonSelector);

    const fileInputSelector = 'input[type="file"]';
    const inputFile = await page.$(fileInputSelector);
    await inputFile.uploadFile(rutaArchivo);

    await esperar(2000);  // Reemplazamos waitForTimeout con nuestra función esperar
    await page.keyboard.press('Enter');  // Enviar el archivo
    console.log(`✅ Archivo ${ultimoArchivo.archivo} enviado al grupo "${nombreGrupo}"`);

    await esperar(15000);  // Reemplazamos waitForTimeout con nuestra función esperar

    await browser.close();
  } catch (error) {
    console.error("❌ Error al enviar el archivo:", error);
  }
}

// === FUNCIÓN PARA MONITOREAR LAS CARPETAS Y ENVIAR LOS NUEVOS ARCHIVOS ===
function monitorearCarpetas() {
  console.log("👀 Monitoreando nuevas carpetas para enviar archivos...");

  chokidar.watch(Object.keys(carpetasYGrupos), { persistent: true }).on('add', async (rutaArchivo) => {
    try {
      const carpeta = path.dirname(rutaArchivo);
      const nombreGrupo = carpetasYGrupos[carpeta];
      console.log(`Archivo nuevo detectado: ${rutaArchivo}`);

      await enviarArchivoWhatsApp(carpeta, nombreGrupo);
    } catch (error) {
      console.error("❌ Error al manejar el archivo detectado:", error);
    }
  });
}

// === AGREGAR MANEJO DE ERRORES GLOBALES ===
process.on('unhandledRejection', (error) => {
  console.error('Uncaught Promise Rejection:', error);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

// === INICIO DEL BOT ===
monitorearCarpetas();