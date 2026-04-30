// functions/api/analyze.js
export async function onRequestPost(context) {
  // context 是 Cloudflare 自动传给你的，里面包含了请求信息和环境变量
  const { request, env } = context;

  // 1. 获取前端传来的参数
  const payload = await request.json();

  // 2. 带上环境变量中的 API Key，转发给 DeepSeek
  // 这里 env.DEEPSEEK_API_KEY 是你在 Cloudflare 后台配置的密码，完全不会泄露
  try {
    const response = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${env.DEEPSEEK_API_KEY}` 
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    
    if (!response.ok) {
      return new Response(JSON.stringify(data), { status: response.status });
    }

    // 3. 把结果返回给前端
    const output = data?.choices?.[0]?.message?.content || "";
    return new Response(JSON.stringify({ output }), {
      headers: { "Content-Type": "application/json" }
    });

  } catch (error) {
    return new Response(error.message, { status: 500 });
  }
}