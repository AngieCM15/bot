import time
from selenium import webdriver
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from webdriver_manager.chrome import ChromeDriverManager

# === FUNCIÓN PARA ELIMINAR CARACTERES FUERA DEL BMP ===
def eliminar_caracteres_no_bmp(texto):
    # Eliminamos los caracteres fuera del BMP (por ejemplo, algunos emoticonos)
    return ''.join(char for char in texto if ord(char) <= 0xFFFF)

# === CONFIGURACIÓN DE PERFIL DE CHROME ===
def crear_driver():
    options = Options()
    options.add_argument("--remote-debugging-port=9222")  # Debugging para desarrolladores (opcional)
    options.add_argument("--no-sandbox")  # Para evitar problemas en entornos sin acceso a la sandbox de Chrome
    options.add_argument("--disable-dev-shm-usage")  # Evita problemas en entornos con recursos limitados
    options.add_argument("--disable-gpu")  # Deshabilita la aceleración de hardware
    options.add_argument("--disable-software-rasterizer")  # Deshabilita el rasterizador de software
    options.add_argument("--start-maximized")  # Inicia la ventana del navegador maximizada
    options.add_argument("--log-level=3")  # Log de nivel 3 (más detallado)

    # Crear un nuevo driver de Chrome
    driver = webdriver.Chrome(service=Service(ChromeDriverManager().install()), options=options)
    return driver

# === PROBAR ENVÍO DE MENSAJE ===
def test_envio():
    grupo_destino = "REPORTES VIÑA VIEJA"   # 👈 cámbialo por el nombre exacto de tu grupo
    mensaje_prueba = "👋 Hola, este es un mensaje de prueba automático."  # Este contiene un emoticono

    # Eliminar caracteres fuera del BMP
    mensaje_prueba = eliminar_caracteres_no_bmp(mensaje_prueba)

    driver = crear_driver()
    wait = WebDriverWait(driver, 40)

    # Abrir WhatsApp Web
    driver.get("https://web.whatsapp.com")
    print("✅ WhatsApp Web abierto, espera que cargue...")

    # Esperar caja de búsqueda
    search = wait.until(EC.presence_of_element_located((By.XPATH, "//div[@contenteditable='true'][@data-tab='3']")))
    print("🔎 Caja de búsqueda lista.")

    # Buscar grupo
    search.click()
    time.sleep(1)
    search.send_keys(grupo_destino)
    time.sleep(2)
    search.send_keys(Keys.ENTER)
    print(f"✅ Grupo '{grupo_destino}' abierto.")

    # Escribir mensaje
    caja_mensaje = wait.until(EC.presence_of_element_located((By.XPATH, "//div[@contenteditable='true'][@data-tab='10']")))
    caja_mensaje.click()
    caja_mensaje.send_keys(mensaje_prueba)
    caja_mensaje.send_keys(Keys.ENTER)
    print("✅ Mensaje enviado con éxito.")

    time.sleep(10)
    driver.quit()

# === EJECUTAR PRUEBA ===
if __name__ == "__main__":
    test_envio()
