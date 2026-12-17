import jwt from 'jsonwebtoken';
import { config } from '../config/env';

// El JWT lleva sub/email/role y tokenVersion (ITV de seguridad).
// Vigencia máxima 24 h (ver capJwtExpiresIn en src/config/env.ts).
// El middleware de auth compara tokenVersion con la BD en cada
// petición: cambiar la contraseña o el rol lo incrementa e
// invalida los tokens anteriores. Los tokens emitidos antes de
// este cambio (sin tokenVersion) se rechazan: hay que volver a
// iniciar sesión.
export type JwtPayload = {
  sub: string;
  email: string;
  role: string;
  tokenVersion: number;
};

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  } as jwt.SignOptions);
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, config.jwtSecret) as JwtPayload;
}
