import os
import time
from datetime import datetime
from threading import Timer
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler
from selenium import webdriver
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from webdriver_manager.chrome import ChromeDriverManager

# === CONFIGURACIÓN: Carpeta → Grupo ===
carpetas_y_grupos = {
    r"C:\Users\OS\OneDrive - AGRICOLA VIÑA VIEJA VIÑA STA ISABEL SAC\Escritorio\ARCHIVOS GRUPOS\REPORTES GENERALES": "REPORTES VIÑA VIEJA",
    r"C:\Users\OS\OneDrive - AGRICOLA VIÑA VIEJA VIÑA STA ISABEL SAC\Escritorio\ARCHIVOS GRUPOS\REPORTES DE COBRANZAS": "Comité de Cobranza",
    r"C:\Users\OS\OneDrive - AGRICOLA VIÑA VIEJA VIÑA STA ISABEL SAC\Escritorio\ARCHIVOS GRUPOS\REPORTES DE DESPACHO": "Viña Vieja"
}

# === CONFIGURACIÓN DE PERFIL DE CHROME ===
CHROME_PROFILE_PATH = r"C:\Users\OS\AppData\Local\Google\Chrome\User Data"
CHROME_PROFILE_DIR = "Default"  # cámbialo a "Profile 1" si es otro

def crear_driver():
    options = Options()
    # Comentado para eliminar el perfil de usuario
    # options.add_argument(f"user-data-dir={CHROME_PROFILE_PATH}")
    # options.add_argument(f"--profile-directory={CHROME_PROFILE_DIR}")
    options.add_argument("--remote-debugging-port=9222")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.add_argument("--disable-gpu")
    options.add_argument("--disable-software-rasterizer")
    options.add_argument("--start-maximized")

    return webdriver.Chrome(service=Service(ChromeDriverManager().install()), options=options)

# === FUNCIÓN DE ENVÍO DE ARCHIVOS POR WHATSAPP ===
def enviar_archivos_whatsapp(archivos, nombre_grupo):
    print(f"\n📂 Detectados archivos: {[os.path.basename(f) for f in archivos]}")
    try:
        archivos_validos = [f for f in archivos if os.path.exists(f)
                            and not os.path.basename(f).startswith("~")
                            and not f.lower().endswith(".tmp")]

        if not archivos_validos:
            print("⚠ No hay archivos válidos para enviar.")
            return

        driver = crear_driver()
        wait = WebDriverWait(driver, 40)
        driver.get("https://web.whatsapp.com")

        # Esperar que cargue el cuadro de búsqueda
        search = wait.until(EC.presence_of_element_located((By.XPATH, "//div[@contenteditable='true'][@data-tab='3']")))

        print("✅ WhatsApp Web cargado.")

        # Buscar grupo
        search.click()
        time.sleep(1)
        search.send_keys(nombre_grupo)
        time.sleep(2)
        search.send_keys(Keys.ENTER)
        print(f"✅ Grupo '{nombre_grupo}' abierto.")

        # Adjuntar archivos
        boton_plus = wait.until(EC.element_to_be_clickable((By.XPATH, "//span[@data-icon='plus-rounded']/ancestor::button")))
        boton_plus.click()
        time.sleep(1)
        file_input = driver.find_element(By.CSS_SELECTOR, "input[type='file']")
        file_input.send_keys("\n".join(archivos_validos))

        # Enviar
        enviar_btn = wait.until(EC.element_to_be_clickable((By.XPATH, "//div[@role='button' and @aria-label='Enviar'] | //button[@aria-label='Enviar'] | //div[contains(@data-testid,'send')]")))
        time.sleep(2)
        enviar_btn.click()
        print("✅ Archivos enviados correctamente.")

        # Enviar mensaje de confirmación
        mensaje_final = f"✅ Envío automático completado ({datetime.now().strftime('%d/%m/%Y %H:%M')})"
        caja_mensaje = wait.until(EC.presence_of_element_located((By.XPATH, "//div[@contenteditable='true'][@data-tab='10']")))
        caja_mensaje.click()
        caja_mensaje.send_keys(mensaje_final)
        caja_mensaje.send_keys(Keys.ENTER)
        print("✅ Mensaje final enviado.")

        # Cerrar navegador
        time.sleep(10)
        driver.quit()

        # Eliminar archivos enviados
        for archivo in archivos_validos:
            try:
                os.remove(archivo)
                print(f"🗑 Archivo eliminado: {archivo}")
            except Exception as err:
                print(f"⚠ No se pudo eliminar: {archivo} - {err}")

    except Exception as e:
        print(f"❌ Error al enviar archivos: {e}")

# === OBSERVADOR DE CARPETAS ===
class WatcherHandler(FileSystemEventHandler):
    def __init__(self, grupo_por_carpeta):  # CORREGIDO AQUÍ: __init__ en lugar de _init_
        super().__init__()
        self.grupo_por_carpeta = grupo_por_carpeta
        self.buffer_archivos = {}
        self.timer = {}

    def manejar_envio(self, carpeta):
        archivos = self.buffer_archivos.pop(carpeta, [])
        self.timer.pop(carpeta, None)
        grupo_destino = self.grupo_por_carpeta.get(carpeta)
        if grupo_destino and archivos:
            enviar_archivos_whatsapp(archivos, grupo_destino)
        elif not grupo_destino:
            print(f"⚠ No hay grupo configurado para la carpeta: {carpeta}")

    def on_created(self, event):
        if not event.is_directory:
            carpeta = os.path.dirname(event.src_path)
            self.buffer_archivos.setdefault(carpeta, []).append(event.src_path)

            if carpeta not in self.timer or not self.timer[carpeta].is_alive():
                self.timer[carpeta] = Timer(60.0, self.manejar_envio, args=[carpeta])
                self.timer[carpeta].start()
                print(f"⏳ Se detectó archivo en: {carpeta}. Esperando 1 minuto antes de enviar...")

# === INICIAR OBSERVADOR ===
if __name__ == "__main__":
    print("👀 Monitoreando carpetas...")
    event_handler = WatcherHandler(grupo_por_carpeta=carpetas_y_grupos)
    observer = Observer()

    for carpeta, grupo in carpetas_y_grupos.items():
        if os.path.exists(carpeta):
            observer.schedule(event_handler, path=carpeta, recursive=False)
            print(f"🔍 Observando: {carpeta} → Grupo: {grupo}")
        else:
            print(f"⚠ Carpeta no encontrada: {carpeta}")

    observer.start()

    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        observer.stop()
    observer.join()
