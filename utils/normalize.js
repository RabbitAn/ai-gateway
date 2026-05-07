export function claudeToOpenAI(res){

  return {
    id: "chatcmpl-" + Date.now(),
    object: "chat.completion",
    created: Math.floor(Date.now()/1000),
    model: res.model,

    choices:[
      {
        index:0,
        message:{
          role:"assistant",
          content: res.content?.[0]?.text || ""
        },
        finish_reason: res.stop_reason || "stop"
      }
    ],

    usage:{
      prompt_tokens: res.usage?.input_tokens || 0,
      completion_tokens: res.usage?.output_tokens || 0,
      total_tokens:
        (res.usage?.input_tokens || 0) +
        (res.usage?.output_tokens || 0)
    }
  }
}

export function openaiToOpenAI(res){
  return res
}