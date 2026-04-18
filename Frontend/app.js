// 控制面板显示/隐藏
function toggleDevTools() {
    const devTools = document.getElementById('dev-tools');
    devTools.classList.toggle('hidden');
}

// 核心触发函数
async function triggerScenario(time, day, location, mood) {
    const aiCard = document.getElementById('ai-card');
    const cardCopy = document.getElementById('card-copy');
    const actionPlan = document.getElementById('action-plan');
    const actionTitle = document.getElementById('action-title');
    const actionItems = document.getElementById('action-items');
    const actionBtn = document.getElementById('action-btn');

    // 1. 先把卡片弹出来，显示正在思考（增加 AI 感）
    aiCard.style.bottom = '20px'; // 卡片上浮
    actionPlan.classList.add('hidden');
    cardCopy.innerHTML = '<span class="animate-pulse">大模型正在感知你的时空状态...</span>';

    try {
        // 2. 向你刚才跑通的 Python 后端发送请求
        const response = await fetch('http://127.0.0.1:8000/api/trigger_echo', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                current_time: time,
                day_type: day,
                location_status: location,
                current_mood: mood
            })
        });

        const data = await response.json();

        // 3. 把大模型生成的数据渲染到页面上
        if (data.trigger) {
            // 打字机效果展示文案 (极客感拉满)
            cardCopy.innerText = data.card_copy;
            
            // 渲染行动清单
            if (data.action_plan) {
                actionTitle.innerText = data.action_plan.title;
                actionBtn.innerText = data.action_plan.button_text;
                
                // 清空旧列表，填入新列表
                actionItems.innerHTML = '';
                data.action_plan.items.forEach(item => {
                    const li = document.createElement('li');
                    li.innerHTML = `👉 ${item}`;
                    actionItems.appendChild(li);
                });
                
                // 显示行动清单区域
                actionPlan.classList.remove('hidden');
            }
        } else {
            cardCopy.innerText = "当前状态不需要唤醒哦，继续享受当下吧~";
        }

    } catch (error) {
        // 万一后端没开，前端也要有保底！
        console.error("请求后端失败:", error);
        cardCopy.innerText = "哎呀，跨时空连接失败了！请确保后端服务已经启动。";
    }
}