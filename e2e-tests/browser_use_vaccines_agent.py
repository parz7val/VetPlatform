"""
Script de Automatización y Certificación E2E con Browser Use (Python + Playwright)
Proyecto: Petfhans Web Platform - Módulo de Vacunación de Mascotas
Referencia: github.com/browser-use/browser-use

Requisitos:
    pip install browser-use playwright langchain-openai pydantic
    playwright install chromium
"""

import asyncio
import os
from typing import Optional
from pydantic import BaseModel, Field

# Componentes de Browser Use
from browser_use import Agent, Controller
from browser_use.browser.browser import Browser, BrowserConfig
from browser_use.browser.context import BrowserContext, BrowserContextConfig
from langchain_openai import ChatOpenAI

# 1. Definición de Esquemas de Aserción Estructurada
class VaccineStatusAssertion(BaseModel):
    vaccine_name: str = Field(description="Nombre canónico de la vacuna")
    expected_status: str = Field(description="Estado esperado: 'Al día', 'Vencida', 'Próxima', 'Pendiente'")
    countdown_text: Optional[str] = Field(default=None, description="Texto de cuenta regresiva o días restantes")
    badge_color_class: Optional[str] = Field(default=None, description="Clase CSS esperada: status-active, status-overdue, etc.")

# 2. Inicialización del Controlador con Herramientas Custom para el Dominio Petfhans
controller = Controller()

@controller.action('assert_vaccine_row', param_model=VaccineStatusAssertion)
async def assert_vaccine_row(params: VaccineStatusAssertion, browser: BrowserContext) -> str:
    """
    Herramienta de aserción determinista en el DOM ejecutada por el agente Browser Use.
    Inspecciona directamente el árbol DOM mediante Playwright para certificar el estado y semáforo.
    """
    page = await browser.get_current_page()
    
    # Selector de la fila de la vacuna en la tabla PetVaccinesTracker
    row_xpath = f"//tr[contains(@class, 'tracker-row')][.//span[contains(text(), '{params.vaccine_name}')]]"
    row = page.locator(row_xpath)
    
    if await row.count() == 0:
        return f"FALLO_ASERCION: No se encontró ninguna fila para la vacuna '{params.vaccine_name}'"
    
    # 1. Validar texto de la insignia de estado
    status_badge = row.locator('.status-badge')
    badge_text = await status_badge.inner_text()
    if params.expected_status.lower() not in badge_text.lower():
        return f"FALLO_ASERCION: Estado visual incorrecto. Esperado '{params.expected_status}', Obtenido '{badge_text}'"
        
    # 2. Validar semáforo CSS
    if params.badge_color_class:
        badge_class = await status_badge.get_attribute('class') or ''
        if params.badge_color_class not in badge_class:
            return f"FALLO_ASERCION: Semáforo incorrecto. Se esperaba clase '{params.badge_color_class}', obtenida '{badge_class}'"

    # 3. Validar texto de cuenta regresiva si aplica
    if params.countdown_text:
        next_dose_elem = row.locator('.next-dose-relative, .next-dose-date')
        if await next_dose_elem.count() > 0:
            obtained_countdown = await next_dose_elem.inner_text()
            if params.countdown_text.lower() not in obtained_countdown.lower():
                return f"FALLO_ASERCION: Cuenta regresiva inconsistente. Se esperaba contener '{params.countdown_text}', obtenido '{obtained_countdown}'"

    return f"EXITO_ASERCION: Vacuna '{params.vaccine_name}' validada correctamente con estado '{params.expected_status}'."


# 3. Función Principal de Orquestación E2E
async def run_petfhans_vaccines_e2e():
    base_url = os.getenv("E2E_BASE_URL", "http://localhost:3000")
    test_pet_id = os.getenv("E2E_PET_ID", "pet-test-123")
    
    # Configuración del Navegador Playwright gestionado por Browser Use
    browser_config = BrowserConfig(
        headless=False,  # Visualización en vivo para observabilidad
        disable_security=True,
    )
    browser = Browser(config=browser_config)

    # Configuración de Contexto con resolución de pantalla estándar de escritorio
    context_config = BrowserContextConfig(
        viewport_expansion=0,
        browser_window_size={"width": 1280, "height": 900},
        trace_path="./e2e-traces/browser_use_vaccines",
        save_recording_path="./e2e-recordings"
    )
    context = BrowserContext(browser=browser, config=context_config)

    # Modelo de Lenguaje Multimodal (Capaz de procesar capturas y árbol DOM anotado)
    llm = ChatOpenAI(
        model=os.getenv("BROWSER_USE_MODEL", "gpt-4o"),
        temperature=0.0
    )

    # Misión de Pruebas: Verificación de los 6 flujos clínicos
    task_instructions = f"""
    Eres el Auditor Principal de Calidad E2E para Petfhans Platform.
    Tu objetivo es verificar de forma exhaustiva el Módulo de Vacunación en: {base_url}/owner/pets/{test_pet_id}

    Ejecuta estrictamente los siguientes pasos secuenciales:

    [PASO 1 - Verificación de Acceso y Estructura Inicial]
    - Navega a {base_url}/owner/pets/{test_pet_id}
    - Localiza la tarjeta de 'Vacunas' (PetVaccinesTracker).
    - Verifica que existan las pestañas 'Obligatorias' y 'Recomendadas'.

    [PASO 2 - Apertura del Formulario]
    - Haz clic en el botón 'Registrar otra vacuna'.
    - Verifica que el modal emergente 'Registrar nueva vacuna' esté abierto y visible.

    [PASO 3 - Validación de Datos Inválidos (Caso Negativo)]
    - Con el campo de 'Nombre de la Vacuna' vacío, pulsa en el botón 'Guardar'.
    - Verifica que el formulario impida el envío o muestre el mensaje de error de validación.

    [PASO 4 - Registro Exitoso de Nueva Vacuna]
    - Rellena el campo 'Nombre de la Vacuna' con: 'Rabia Anual 2026'
    - Rellena 'Fecha de Aplicación' con la fecha de hoy.
    - Rellena 'Próxima Dosis' con una fecha a 365 días en el futuro (ej. dentro de un año).
    - Rellena 'Número de Lote' con: 'LOT-BU-2026-X'
    - Haz clic en 'Guardar'.
    - Espera a que el modal se cierre automáticamente.

    [PASO 5 - Verificación Inmediata en la Lista (Semáforo Verde y Cuenta Regresiva)]
    - Utiliza la herramienta 'assert_vaccine_row' para comprobar la vacuna 'Rabia Anual 2026'.
    - Asegúrate de que el estado sea 'Al día' con semáforo verde (status-active).
    - Verifica que la cuenta regresiva muestre 'en 365 días' o similar.

    [PASO 6 - Filtrado y Pestañas]
    - Haz clic en la pestaña 'Recomendadas'.
    - Verifica que la lista cambie para mostrar vacunas del catálogo recomendado (ej. Leptospirosis o Tos de las perreras).
    - Vuelve a la pestaña 'Obligatorias' y confirma que 'Rabia Anual 2026' sigue presente.

    Al finalizar, toma una captura de pantalla final y concluye con el informe del estado de cada aserción.
    """

    agent = Agent(
        task=task_instructions,
        llm=llm,
        browser_context=context,
        controller=controller,
        use_vision=True,  # Habilita el análisis visual del semáforo y diseño
        max_actions_per_step=3,
        save_conversation_path="./e2e-logs/browser_use_conversation.json"
    )

    try:
        print("[Browser Use E2E] Iniciando ejecución del agente autónomo...")
        history = await agent.run(max_steps=25)
        print("[Browser Use E2E] Ejecución completada.")
        print(f"[Browser Use E2E] Resultado final: {history.final_result()}")
    finally:
        await context.close()
        await browser.close()

if __name__ == "__main__":
    asyncio.run(run_petfhans_vaccines_e2e())
