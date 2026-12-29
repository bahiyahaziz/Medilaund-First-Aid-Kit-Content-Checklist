import { POST } from '../../api/submit.js';
import { serve } from '../../lib/http.js';

export default serve({ POST });
export const config = { path: '/api/submit' };
