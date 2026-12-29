import { GET, POST } from '../../api/admin.js';
import { serve } from '../../lib/http.js';

export default serve({ GET, POST });
export const config = { path: '/api/admin' };
