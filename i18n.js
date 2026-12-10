// English / Spanish. Default Spanish (the picking team reads Spanish). Exact English strings are looked up;
// plant names, zone names (H1, Container, Muchos, Falta...) and AppSheet column names stay as they are.
let lang = 'es';
try { const v = localStorage.getItem('oa_lang'); if (v === 'en' || v === 'es') lang = v; } catch (e) { /* ignore */ }
export const getLang = () => lang;
export function setLang(l) { lang = l === 'en' ? 'en' : 'es'; try { localStorage.setItem('oa_lang', lang); } catch (e) { /* ignore */ } document.documentElement.lang = lang; }
document.documentElement.lang = lang;

const ES = {
  // chrome
  'This Google account is not allowed to use the app. Ask your manager to add it.': 'Esta cuenta de Google no tiene permiso para usar la app. Pide a tu jefe que la agregue.', 'The access list cannot be read right now. Try again in a minute.': 'No se puede leer la lista de acceso ahora. Intenta de nuevo en un minuto.',
  'Please sign in again.': 'Inicia sesión otra vez.', 'Print label': 'Imprimir etiqueta', 'Partial': 'Falta', 'Label': 'Etiqueta', 'How many labels?': '¿Cuántas etiquetas?', 'Print': 'Imprimir', 'Sending…': 'Enviando…', 'labels sent': 'etiquetas enviadas', 'Choose 1 to 200 labels.': 'Elige de 1 a 200 etiquetas.', 'This row changed in the sheet. Nothing was printed. Please try again.': 'Esta fila cambió en la hoja. No se imprimió nada. Intenta otra vez.', 'Could not print. Try again.': 'No se pudo imprimir. Intenta otra vez.', 'No connection. Nothing was printed. Try again.': 'Sin conexión. No se imprimió nada. Intenta otra vez.',
  'Saved': 'Guardado', 'Updating…': 'Actualizando…', 'Saved copy': 'Copia guardada', 'Saving…': 'Guardando…', 'Offline – will send later': 'Sin conexión – se enviará después', 'Problem – tap to retry': 'Problema – toca para reintentar',
  'Search': 'Buscar', 'Refresh': 'Actualizar', 'Clear': 'Borrar', 'Back': 'Atrás', 'Close': 'Cerrar', 'User menu': 'Menú de usuario', 'Views': 'Vistas',
  'Loading data…': 'Cargando datos…', 'Sending…': 'Enviando…', 'Checking…': 'Revisando…',
  'Nothing here': 'No hay nada aquí', 'No items in this view right now.': 'Ahora no hay nada en esta vista.', 'No items match your search.': 'Nada coincide con tu búsqueda.',
  'Yes': 'Sí', 'No': 'No', 'Save': 'Guardar', 'Cancel': 'Cancelar', 'Details': 'Detalles', 'Less': 'Menos', 'More': 'Más',
  // tabs and views
  'Picking': 'Picking', 'Double Check': 'Double Check', 'Special Order': 'Pedido especial', 'Add Racks': 'Racks',
  'Todos': 'Todos', 'picked': 'sacados', 'checked': 'revisados', 'Picked': 'Sacado', 'Tap to undo': 'Toca para deshacer', 'Left': 'Faltan', 'Order qty': 'Cantidad de orden',
  'Picked Only': 'Solo sacados', 'Shared for everyone': 'Igual para todos', 'Select Pull Date': 'Selecciona la fecha', 'All dates': 'Todas las fechas', 'No date': 'Sin fecha',
  'CT Special Orders': 'Pedidos especiales CT', 'Mark as fully picked': 'Marcar todo sacado', 'Qty ordered': 'Cantidad pedida',
  'Pick partial qty': 'Sacar cantidad parcial', 'Tap ½ to pick a partial qty': 'Toca ½ para sacar una cantidad parcial', 'Tap a row to see its photo and details.': 'Toca una fila para ver su foto y detalles.', 'No photo yet': 'Aún sin foto',
  'Select a special order': 'Selecciona un pedido especial', 'Details and edits appear here.': 'Aquí aparecen los detalles y cambios.',
  'Qty left': 'Faltan', 'Picked by': 'Sacado por', 'Double checked by': 'Revisado por', 'Quantities': 'Cantidades',
  'Partially picked qty must be smaller than Order Qty': 'La cantidad parcial debe ser menor que la cantidad de orden',
  'This row changed in the sheet. Nothing was saved. Please tap again.': 'Esta fila cambió en la hoja. No se guardó nada. Toca otra vez.',
  'This special order changed in the sheet. Nothing was saved. Please tap again.': 'Este pedido especial cambió en la hoja. No se guardó nada. Toca otra vez.',
  'Checked in as': 'Registrado como', 'Has a helper (ayudante)': 'Tiene ayudante', 'with helper': 'con ayudante', 'Helper (ayudante)': 'Ayudante', 'Helper: Yes': 'Ayudante: Sí', 'Helper: No': 'Ayudante: No',
  // login
  'Order picking for the CTG team': 'Sacar pedidos para el equipo CTG', 'Who is working?': '¿Quién está trabajando?', 'Choose your name…': 'Elige tu nombre…', 'Other name…': 'Otro nombre…',
  'Your name': 'Tu nombre', 'e.g. Maria': 'p. ej. María', 'Do you have a helper (ayudante) today?': '¿Tienes ayudante hoy?', 'Then sign in with Google': 'Ahora inicia sesión con Google',
  'Continue': 'Continuar', 'Please choose your name first, then sign in with Google.': 'Primero elige tu nombre y luego inicia sesión con Google.',
  'No connection. Try again.': 'Sin conexión. Inténtalo de nuevo.', 'Could not sign in': 'No se pudo iniciar sesión', 'New day: please sign in again.': 'Nuevo día: inicia sesión otra vez.',
  'Please choose your name.': 'Elige tu nombre.', 'Google sign-in failed. Please try again.': 'Falló el inicio de sesión con Google. Inténtalo de nuevo.',
  'Is this you?': '¿Eres tú?', 'Signed in as': 'Sesión de', 'Yes, I am': 'Sí, soy', 'No, switch user': 'No, cambiar de usuario',
  // menu / reports
  'Language': 'Idioma', 'Theme': 'Tema', 'Automatic': 'Automático', 'Light': 'Claro', 'Dark': 'Oscuro', 'Current users': 'Usuarios conectados', 'Give feedback': 'Dar opinión', 'Open CTG Dash': 'Abrir CTG Dash', 'Devices and names': 'Dispositivos y nombres', 'Refresh now': 'Actualizar ahora', 'Switch user': 'Cambiar de usuario',
  'This account is already logged in': 'Esta cuenta ya está conectada', 'already logged in on another device today': 'ya está conectada en otro dispositivo hoy', 'Continue anyway?': '¿Continuar de todos modos?',
  'Yes, continue': 'Sí, continuar', 'No, sign out': 'No, salir', 'since': 'desde', 'you': 'tú', 'Logged in': 'Conectado', 'last seen': 'visto', 'No one logged in yet today.': 'Nadie se ha conectado hoy.',
  'Same account logged in on more than one device': 'La misma cuenta está conectada en más de un dispositivo', '⚠ This account is logged in on more than one device': '⚠ Esta cuenta está conectada en más de un dispositivo', 'tap to see': 'toca para ver',
  'Rescan': 'Revisar otra vez', 'The report needs a connection.': 'El informe necesita conexión.', 'Last 14 days. Each app open or sign-in is one session. Times are Pacific.': 'Últimos 14 días. Cada apertura o inicio de sesión es una sesión. Horas del Pacífico.',
  'Today': 'Hoy', 'Device': 'Dispositivo', 'names today': 'nombres hoy', 'session': 'sesión', 'sessions': 'sesiones', 'last': 'último', 'More than one name today': 'Más de un nombre hoy',
  'No device had more than one name today.': 'Ningún dispositivo tuvo más de un nombre hoy.', 'Other devices': 'Otros dispositivos',
  // feedback
  'Quick question': 'Pregunta rápida', 'Add photo or screenshot': 'Añadir foto o captura de pantalla', 'Photos': 'Fotos', 'Photo': 'Foto', 'Remove photo': 'Quitar foto', 'You can also paste or drop a screenshot here.': 'También puedes pegar o soltar aquí una captura de pantalla.', 'Could not read this image.': 'No se pudo leer esta imagen.', 'Maximum 3 photos.': 'Máximo 3 fotos.', 'Not now': 'Ahora no', 'Next': 'Siguiente', 'Skip': 'Omitir', 'Send': 'Enviar', 'Question': 'Pregunta', 'of': 'de',
  'Thank you. This helps us improve the app.': 'Gracias. Esto nos ayuda a mejorar la app.', 'Could not send. Try again.': 'No se pudo enviar. Inténtalo de nuevo.', 'Could not load. Try again.': 'No se pudo cargar. Inténtalo de nuevo.'
};
export function t(s) { return lang === 'es' && typeof s === 'string' && ES[s] !== undefined ? ES[s] : s; }
export const tItems = n => (lang === 'es' ? (n === 1 ? 'fila' : 'filas') : (n === 1 ? 'item' : 'items'));
export const tSignedIn = n => (lang === 'es' ? 'Sesión de ' : 'Signed in as ') + n;
export const tGoogle = e => (lang === 'es' ? 'Cuenta de Google: ' : 'Google account: ') + e;
export const tPicked = n => (lang === 'es' ? 'Sacado · ' : 'Picked · ') + n;
