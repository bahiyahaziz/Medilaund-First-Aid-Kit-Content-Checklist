import { GET } from '../../api/kit.js';
import { serve } from '../../lib/http.js';

export default serve({ GET });
export const config = { path: '/api/kit' };
