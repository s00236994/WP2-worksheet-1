import { Request, Response, CookieOptions } from 'express';
import { AuthService } from '../services/auth';
import { UnauthorizedError } from '../utils/apperrors';

const REFRESH_COOKIE = 'refreshToken';

const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: false,  // https only in production
  sameSite: 'strict', // localhost:4200 -> localhost:3006 counts as same-site
  path: '/api/v1/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

// clearCookie needs the same options except for maxAge
const { maxAge, ...clearCookieOptions } = refreshCookieOptions;

const authService = new AuthService();
export class AuthController {

  /**
   * @openapi
   * /auth/register:
   *   post:
   *     summary: Register a new user
   *     tags:
   *       - Auth
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/RegisterInput'
   *     responses:
   *       201:
   *         description: User created
   *       400:
   *         description: Validation failed
   *       409:
   *         description: User already exists
   *       500:
   *         description: Internal server error
   */

  register = async (req: Request, res: Response): Promise<void> => {

    const { name, email, password } = req.body;
    const user = await authService.register(name, email, password);

    res.status(201).json(user);
  };


  /**
* @openapi
* /auth/login:
*   post:
*     summary: Log in and receive a JWT
*     tags:
*       - Auth
*     requestBody:
*       required: true
*       content:
*         application/json:
*           schema:
*             $ref: '#/components/schemas/LoginInput'
*     responses:
*       200:
*         description: Logged in, returns { token }
*       400:
*         description: Validation failed
*       401:
*         description: Invalid credentials
*       500:
*         description: Internal server error
*/

  login = async (req: Request, res: Response): Promise<void> => {

    const { email, password } = req.body;
    const { accessToken, refreshToken } = await authService.login(email, password);

    res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions);
    res.status(200).json({ token: accessToken });
  };



  /**
* @openapi
* /auth/me:
*   get:
*     summary: Get the logged-in user
*     tags:
*       - Auth
*     responses:
*       200:
*         description: The user the token belongs to
*       401:
*         description: Missing, invalid or expired token
*/

  me = async (req: Request, res: Response): Promise<void> => {

    // req.user was set by authenticateJWT
    const user = await authService.getUserById(req.user!.sub);

    res.status(200).json(user);
  };

  /**
 * @openapi
 * /auth/refresh:
 *   post:
 *     summary: Get a new access token using the refreshToken cookie
 *     description: The refresh token is rotated, so a new cookie is set each time.
 *     tags:
 *       - Auth
 *     responses:
 *       200:
 *         description: Returns { token }
 *       401:
 *         description: Missing, invalid or expired refresh token
 */

  refresh = async (req: Request, res: Response): Promise<void> => {
    const oldToken = req.cookies?.[REFRESH_COOKIE];
    if (!oldToken) throw new UnauthorizedError('No refresh token');

    try {
      const { accessToken, refreshToken } = await authService.refresh(oldToken);

      res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions);
      res.status(200).json({ token: accessToken });
    } catch (error) {
      // The cookie is no good, so remove it before passing the error on
      res.clearCookie(REFRESH_COOKIE, clearCookieOptions);
      throw error;
    }
  };


  /**
   * @openapi
   * /auth/logout:
   *   post:
   *     summary: Log out and revoke the refresh token
   *     tags:
   *       - Auth
   *     responses:
   *       204:
   *         description: Logged out (also succeeds if already logged out)
   */
  logout = async (req: Request, res: Response): Promise<void> => {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (token) await authService.logout(token);

    res.clearCookie(REFRESH_COOKIE, clearCookieOptions);
    res.sendStatus(204);
  };


  /**
 * @openapi
 * /auth/logout-all:
 *   post:
 *     summary: Log out of every device
 *     tags:
 *       - Auth
 *     responses:
 *       204:
 *         description: All refresh tokens deleted
 *       401:
 *         description: Missing, invalid or expired token
 */
  logoutAll = async (req: Request, res: Response): Promise<void> => {
    // req.user was set by authenticateJWT
    await authService.logoutAll(req.user!.sub);

    res.clearCookie(REFRESH_COOKIE, clearCookieOptions);
    res.sendStatus(204);
  };
}
