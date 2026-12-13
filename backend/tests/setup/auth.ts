import jwt from 'jsonwebtoken';

/** Builds a token exactly as the server would, with overridable options for edge cases. */
export function tokenFor(
  user: { id: string; role: string },
  {
    secret = process.env.JWT_SECRET!,
    expiresIn = 3600,
  }: { secret?: string; expiresIn?: number } = {},
) {
  return jwt.sign({ role: user.role }, secret, {
    subject: user.id,
    algorithm: 'HS256',
    expiresIn,
  });
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
