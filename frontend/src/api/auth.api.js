import api from './axios';

export const authApi = {
  login: (credentials) => api.post('/auth/login', credentials),
  logout: (userId) => api.post('/auth/logout', null, { params: { userId } }),
  refreshToken: (refreshToken) => api.post('/auth/refresh', { refreshToken }),
};
