const AUTH_KEYS = ['token', 'usuario', 'userRole'];

export const getAuthValue = (key) => sessionStorage.getItem(key);

export const saveAuthSession = ({ token, usuario, role }) => {
  clearAuthSession();
  sessionStorage.setItem('token', token);
  sessionStorage.setItem('usuario', usuario);
  sessionStorage.setItem('userRole', role);
};

export const clearAuthSession = () => {
  AUTH_KEYS.forEach((key) => {
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
  });
};
