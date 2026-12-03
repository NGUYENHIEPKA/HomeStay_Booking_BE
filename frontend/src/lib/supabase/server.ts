// File stub rỗng - Frontend không còn kết nối trực tiếp Supabase Server nữa
export async function createClient(): Promise<any> {
  return {
    auth: {
      getSession: async () => ({ data: { session: null } }),
      getUser: async () => ({ data: { user: null } }),
    },
    from: () => ({
      select: () => ({ eq: () => ({ order: () => ({ data: [] }) }), data: [] }),
    }),
  };
}
