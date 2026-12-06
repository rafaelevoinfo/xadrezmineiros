import nodemailer, { type Transporter } from 'nodemailer';

export type Mensagem = { para: string; assunto: string; html: string };

let transporte: Transporter | undefined;

function obterTransporte(host: string): Transporter {
  transporte ??= nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
  return transporte;
}

/**
 * Envia um e-mail via SMTP. Sem `SMTP_HOST` (desenvolvimento), apenas registra a mensagem
 * com `console.info` para que o link possa ser copiado do terminal.
 */
export async function enviarEmail(m: Mensagem): Promise<void> {
  const host = process.env.SMTP_HOST;
  if (!host) {
    console.info(`[e-mail] Para: ${m.para}\nAssunto: ${m.assunto}\n${m.html}`);
    return;
  }
  await obterTransporte(host).sendMail({
    from: process.env.SMTP_FROM,
    to: m.para,
    subject: m.assunto,
    html: m.html,
  });
}
