// File stub rỗng - Frontend không còn kết nối trực tiếp Supabase Client nữa
export function createClient(): any {
  return {
    auth: {
      signOut: async () => {},
      getSession: async () => ({ data: { session: null } }),
      getUser: async () => ({ data: { user: null } }),
    },
  };
}
