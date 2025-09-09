const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
const chokidar = require('chokidar');

// === CONFIGURACIÓN: Ruta de carpeta y grupo ===
const carpetaDeReportes = 'C:/Users/OS/OneDrive - AGRICOLA VIÑA VIEJA VIÑA STA ISABEL SAC/Escritorio/ARCHIVOS GRUPOS/REPORTES GENERALES';
const grupoDestino = 'Automatización'; // Grupo al que se enviarán los archivos

// === FUNCIONES AUXILIARES ===

// Función para eliminar caracteres fuera del BMP (por ejemplo, algunos emoticonos)
const eliminarCaracteresNoBMP = (texto) => {
    return texto.split('').filter(char => char.codePointAt(0) <= 0xFFFF).join('');
};

// === CONFIGURACIÓN DE PUPPETEER ===
const crearDriver = async () => {
    const browser = await puppeteer.launch({
        headless: false,  // No usaremos headless para poder ver el QR
        args: [
            '--no-sandbox',
            '--disable-dev-shm-usage',
            '--start-maximized',
            '--disable-extensions',
            '--remote-debugging-port=9222'
        ]
    });
    const page = await browser.newPage();
    return { browser, page };
};

// === FUNCIONES DE AUTENTICACIÓN (Escaneo del QR) ===
const autenticarConQR = async () => {
    const { browser, page } = await crearDriver();

    console.log('Generando código QR, por favor escanéalo con WhatsApp en tu teléfono...');
    await page.goto('https://web.whatsapp.com');

    // Esperar a que el código QR cargue
    await page.waitForSelector('canvas', { visible: true });

    // Esperar a que la sesión se haya iniciado (es decir, que se haya cargado la interfaz de WhatsApp Web)
    await page.waitForSelector('div[contenteditable="true"][data-tab="3"]', { visible: true });

    console.log('✅ Sesión autenticada correctamente.');

    return { browser, page };
};

// === FUNCIONES DE ENVÍO A WHATSAPP ===
const enviarArchivoWhatsApp = async (archivo) => {
    console.log(`📂 Detectado archivo: ${path.basename(archivo)}`);

    try {
        const { browser, page } = await autenticarConQR(); // Este paso será bloqueante hasta que escanees el QR
        await page.goto('https://web.whatsapp.com');

        // Esperar a que el chat cargue y aparecer el input de búsqueda
        await page.waitForSelector('div[contenteditable="true"][data-tab="3"]', { visible: true });
        console.log("✅ Caja de búsqueda cargada.");

        // Buscar el grupo
        await page.click("div[contenteditable='true'][data-tab='3']");
        await page.type("div[contenteditable='true'][data-tab='3']", grupoDestino);
        await page.keyboard.press('Enter');
        console.log(`✅ Grupo '${grupoDestino}' abierto.`);

        // Esperar a que el chat se cargue
        // Cambié la espera para que busque el icono de adjuntar un poco más robustamente.
        await page.waitForSelector("span[data-icon='plus-rounded'],span[data-icon='attachment']", { visible: true });
        console.log("✅ Icono de adjuntar cargado.");

        // Adjuntar archivo
        const fileInput = await page.$("input[type='file']");
        await fileInput.uploadFile(archivo);

        // Enviar archivo
        const enviarBtn = await page.$("span[data-icon='wds-ic-send-filled']");
        await enviarBtn.click();
        console.log("✅ Archivo enviado correctamente.");

        // Enviar mensaje de confirmación con la fecha de hoy
        const fechaHoy = new Date().toLocaleDateString();
        const mensajeFinal = `✅ Reporte del día ${fechaHoy}`;
        const mensajeInput = await page.$("div[contenteditable='true'][data-tab='10']");
        await mensajeInput.click();
        await mensajeInput.type(mensajeFinal);
        await mensajeInput.keyboard.press('Enter');
        console.log("✅ Mensaje final enviado.");

        await page.waitForTimeout(5000); // Esperar para asegurar que todo se haya enviado correctamente
        await browser.close();

        // Eliminar archivo enviado
        try {
            fs.unlinkSync(archivo);
            console.log(`🗑 Archivo eliminado: ${archivo}`);
        } catch (err) {
            console.log(`⚠ No se pudo eliminar el archivo: ${archivo} - ${err}`);
        }
    } catch (error) {
        console.error(`❌ Error al enviar archivo: ${error}`);
    }
};

// === OBSERVADOR DE CARPETA ===
const watcher = chokidar.watch(carpetaDeReportes, {
    persistent: true,
    ignoreInitial: true
});

watcher.on('add', (filePath) => {
    console.log(`⏳ Archivo detectado: ${filePath}`);
    enviarArchivoWhatsApp(filePath); // Enviar archivo a WhatsApp
});

watcher.on('ready', () => {
    console.log('👀 Monitoreando la carpeta "REPORTES GENERALES"...');
});

// === INICIO DE PROCESO ===
console.log("🔍 Observando carpeta...");