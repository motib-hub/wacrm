/**
 * Fork-only wording for the signed-out screens, in the Spanish the agency
 * and its clients speak ("ingresá", not "ingresa"). Applied over the
 * upstream catalogue at load, so `messages/es.json` stays identical to
 * upstream. Other locales pass through untouched.
 */
type Catalogue = Record<string, unknown>;

const ES: Record<string, Record<string, string>> = {
  LoginPage: {
    titleAccept: 'Entrá para aceptar la invitación',
    descAccept: 'Después de entrar te llevamos a la invitación.',
    linkExpired:
      'Ese enlace venció. Si querías cambiar la contraseña, tocá «Olvidé mi contraseña» y pedí uno nuevo; si estabas confirmando tu correo, registrate de nuevo.',
    linkInvalid:
      'No pudimos entrar con ese enlace. Si estabas confirmando tu correo, puede que ya esté verificado: probá entrar acá abajo. Si querías cambiar la contraseña, pedí un enlace nuevo y abrilo en el mismo navegador.',
  },
  SignupPage: {
    checkEmailTitle: 'Revisá tu correo',
    checkEmailDesc:
      'Te mandamos un enlace de confirmación a <strong>{email}</strong>. Abrilo para verificar tu cuenta.',
    backToSignIn: 'Volver al ingreso',
    titleJoin: 'Creá tu cuenta para unirte',
    title: 'Creá tu cuenta',
    descJoin: 'Verificá tu correo y después aceptá la invitación.',
    desc: 'Completá tus datos para empezar.',
    fullNamePlaceholder: 'Tu nombre y apellido',
    emailPlaceholder: 'nombre@empresa.com',
    confirmPasswordPlaceholder: 'Repetí tu contraseña',
    haveAccount: '¿Ya tenés cuenta?',
    signIn: 'Entrar',
  },
  ForgotPasswordPage: {
    checkEmailTitle: 'Revisá tu correo',
    checkEmailDesc:
      'Te mandamos un enlace para cambiar la contraseña a <strong>{email}</strong>.',
    backToSignIn: 'Volver al ingreso',
    title: 'Recuperá tu contraseña',
    desc: 'Dejanos tu correo y te mandamos un enlace para cambiarla.',
    emailPlaceholder: 'nombre@empresa.com',
    sendLink: 'Enviar enlace',
  },
  ResetPasswordPage: {
    title: 'Elegí una contraseña nueva',
    desc: 'La vas a usar la próxima vez que entres.',
    confirmPasswordPlaceholder: 'Repetí la contraseña nueva',
    submit: 'Guardar contraseña',
    saving: 'Guardando...',
    checking: 'Revisando tu enlace...',
    expiredDesc:
      'Cada enlace sirve una sola vez y vence rápido. Pedí uno nuevo y abrilo en el mismo navegador.',
    backToSignIn: 'Volver al ingreso',
    successDesc: 'Ya entraste con tu contraseña nueva.',
    continueToDashboard: 'Ir al hub',
  },
};

export function applyAuthCopy<T extends Catalogue>(messages: T, locale: string): T {
  if (locale !== 'es') return messages;
  const out: Catalogue = { ...messages };
  for (const [namespace, copy] of Object.entries(ES)) {
    out[namespace] = { ...(messages[namespace] as Catalogue | undefined), ...copy };
  }
  return out as T;
}
