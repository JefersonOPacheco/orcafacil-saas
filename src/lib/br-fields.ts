import { z } from "zod";
import { formatCep, formatDocument, formatPhone, isValidDocument, isValidPhone, onlyDigits } from "./br";

/** Telefone opcional: se preenchido, precisa ter DDD. Sai sempre formatado. */
export const phoneOptional = z
  .string()
  .trim()
  .max(30)
  .default("")
  .refine((v) => !onlyDigits(v) || isValidPhone(v), "Telefone incompleto: informe com DDD, ex.: (11) 98765-4321")
  .transform(formatPhone);

/** Telefone obrigatório, com DDD. */
export const phoneRequired = z
  .string({ required_error: "Informe o telefone" })
  .trim()
  .max(30)
  .refine((v) => isValidPhone(v), "Informe o telefone com DDD, ex.: (11) 98765-4321")
  .transform(formatPhone);

/** CPF ou CNPJ opcional, validado pelos dígitos verificadores. */
export const documentOptional = z
  .string()
  .trim()
  .max(30)
  .default("")
  .refine(isValidDocument, "CPF ou CNPJ inválido. Confira os números.")
  .transform(formatDocument);

export const cepOptional = z.string().trim().max(12).optional().transform((v) => (v === undefined ? v : formatCep(v)));
