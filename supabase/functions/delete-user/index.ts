import { withSupabase } from 'npm:@supabase/server@1'

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    try {
      const { userId } = await req.json()

      if (!userId) {
        return Response.json(
          { error: 'Thiếu userId' },
          { status: 400 }
        )
      }

      const { error } = await ctx.supabaseAdmin.auth.admin.deleteUser(userId)

      if (error) {
        return Response.json(
          { error: error.message },
          { status: 500 }
        )
      }

      return Response.json({
        success: true,
        message: 'Xóa tài khoản Auth thành công'
      })
    } catch (error) {
      return Response.json(
        {
          error: error instanceof Error
            ? error.message
            : 'Có lỗi xảy ra'
        },
        { status: 500 }
      )
    }
  })
}