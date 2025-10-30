// 个人所得税税率表（综合所得适用）
const TAX_BRACKETS = [
    { min: 0, max: 36000, rate: 0.03, deduction: 0 },
    { min: 36000, max: 144000, rate: 0.10, deduction: 2520 },
    { min: 144000, max: 300000, rate: 0.20, deduction: 16920 },
    { min: 300000, max: 420000, rate: 0.25, deduction: 31920 },
    { min: 420000, max: 660000, rate: 0.30, deduction: 52920 },
    { min: 660000, max: 960000, rate: 0.35, deduction: 85920 },
    { min: 960000, max: Infinity, rate: 0.45, deduction: 181920 }
];

// 全局变量
let exerciseRecords = [];
let currentExchangeRate = 7.2; // 默认汇率
let exchangeRateCache = {
    rate: 7.2,
    timestamp: 0,
    cacheDuration: 5 * 60 * 1000 // 5分钟缓存
};

// DOM 元素
const singleExerciseForm = document.getElementById('singleExerciseForm');
const exerciseList = document.getElementById('exerciseList');
const addExerciseBtn = document.getElementById('addExercise');
const calculateMultipleBtn = document.getElementById('calculateMultiple');
const singleResult = document.getElementById('singleResult');
const multipleResult = document.getElementById('multipleResult');

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    addFirstExerciseRecord();
    loadExchangeRate();
    setupExchangeRateAutoUpdate();
});

// 初始化事件监听器
function initializeEventListeners() {
    singleExerciseForm.addEventListener('submit', handleSingleExercise);
    addExerciseBtn.addEventListener('click', addExerciseRecord);
    calculateMultipleBtn.addEventListener('click', calculateMultipleExercises);
}

// 处理单次行权计算
function handleSingleExercise(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const exercisePrice = parseFloat(document.getElementById('exercisePrice').value);
    const marketPrice = parseFloat(document.getElementById('marketPrice').value);
    const shares = parseInt(document.getElementById('shares').value);
    const exchangeRate = parseFloat(document.getElementById('exchangeRate').value);
    
    if (!validateInputs(exercisePrice, marketPrice, shares, exchangeRate)) {
        return;
    }
    
    const result = calculateTax(exercisePrice, marketPrice, shares, exchangeRate);
    displaySingleResult(result);
}

// 验证输入
function validateInputs(exercisePrice, marketPrice, shares, exchangeRate) {
    if (isNaN(exercisePrice) || exercisePrice <= 0) {
        alert('请输入有效的行权价格');
        return false;
    }
    if (isNaN(marketPrice) || marketPrice <= 0) {
        alert('请输入有效的股票市价');
        return false;
    }
    if (isNaN(shares) || shares <= 0) {
        alert('请输入有效的行权股数');
        return false;
    }
    if (isNaN(exchangeRate) || exchangeRate <= 0) {
        alert('请输入有效的汇率');
        return false;
    }
    if (marketPrice <= exercisePrice) {
        alert('股票市价应大于行权价格');
        return false;
    }
    return true;
}

// 计算税金
function calculateTax(exercisePrice, marketPrice, shares, exchangeRate) {
    // 应纳税所得额 = (行权时股价 - 行权价格) × 行权股数 × 汇率
    const taxableIncome = (marketPrice - exercisePrice) * shares * exchangeRate;
    
    // 根据应纳税所得额确定税率和速算扣除数
    const taxBracket = TAX_BRACKETS.find(bracket => 
        taxableIncome >= bracket.min && taxableIncome < bracket.max
    );
    
    if (!taxBracket) {
        // 如果超过最高档，使用最高档税率
        const highestBracket = TAX_BRACKETS[TAX_BRACKETS.length - 1];
        return {
            taxableIncome,
            taxRate: highestBracket.rate,
            quickDeduction: highestBracket.deduction,
            totalTax: taxableIncome * highestBracket.rate - highestBracket.deduction
        };
    }
    
    // 税金 = 应纳税所得额 × 税率 - 速算扣除数
    const totalTax = taxableIncome * taxBracket.rate - taxBracket.deduction;
    
    return {
        taxableIncome,
        taxRate: taxBracket.rate,
        quickDeduction: taxBracket.deduction,
        totalTax: Math.max(0, totalTax) // 确保税金不为负数
    };
}

// 显示单次计算结果
function displaySingleResult(result) {
    document.getElementById('taxableIncome').textContent = formatCurrency(result.taxableIncome);
    document.getElementById('taxRate').textContent = formatPercentage(result.taxRate);
    document.getElementById('quickDeduction').textContent = formatCurrency(result.quickDeduction);
    document.getElementById('totalTax').textContent = formatCurrency(result.totalTax);
    
    singleResult.classList.remove('hidden');
    singleResult.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// 添加第一个行权记录（不带关闭按钮）
function addFirstExerciseRecord() {
    const exerciseId = Date.now();
    const exerciseItem = document.createElement('div');
    exerciseItem.className = 'exercise-item';
    exerciseItem.id = `exercise-${exerciseId}`;
    
    exerciseItem.innerHTML = `
        <div class="bg-gray-50 border border-gray-200 rounded-md p-6">
            <h4 class="text-sm font-semibold text-gray-900 mb-4">行权记录 ${exerciseRecords.length + 1}</h4>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">行权价格 (USD)</label>
                    <input type="number" step="0.01" placeholder="200.00" required
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-black focus:border-black text-sm">
                </div>
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">股票市价 (USD)</label>
                    <input type="number" step="0.01" placeholder="300.00" required
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-black focus:border-black text-sm">
                </div>
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">行权股数</label>
                    <input type="number" placeholder="1000" required
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-black focus:border-black text-sm">
                </div>
            </div>
        </div>
    `;
    
    exerciseList.appendChild(exerciseItem);
    exerciseRecords.push({
        id: exerciseId,
        element: exerciseItem,
        inputs: exerciseItem.querySelectorAll('input')
    });
}

// 添加行权记录（带关闭按钮）
function addExerciseRecord() {
    const exerciseId = Date.now();
    const exerciseItem = document.createElement('div');
    exerciseItem.className = 'exercise-item';
    exerciseItem.id = `exercise-${exerciseId}`;
    
    exerciseItem.innerHTML = `
        <div class="bg-gray-50 border border-gray-200 rounded-md p-6">
            <h4 class="text-sm font-semibold text-gray-900 mb-4">行权记录 ${exerciseRecords.length + 1}</h4>
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">行权价格 (USD)</label>
                    <input type="number" step="0.01" placeholder="200.00" required
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-black focus:border-black text-sm">
                </div>
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">股票市价 (USD)</label>
                    <input type="number" step="0.01" placeholder="300.00" required
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-black focus:border-black text-sm">
                </div>
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">行权股数</label>
                    <input type="number" placeholder="1000" required
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-black focus:border-black text-sm">
                </div>
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">&nbsp;</label>
                    <button type="button" onclick="removeExerciseRecord(${exerciseId})"
                        class="w-10 h-10 bg-gray-200 hover:bg-gray-300 rounded-md transition-colors flex items-center justify-center">
                        <svg class="w-5 h-5 text-gray-900" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    `;
    
    exerciseList.appendChild(exerciseItem);
    exerciseRecords.push({
        id: exerciseId,
        element: exerciseItem,
        inputs: exerciseItem.querySelectorAll('input')
    });
}

// 移除行权记录
function removeExerciseRecord(exerciseId) {
    if (exerciseRecords.length <= 1) {
        alert('至少需要保留一条行权记录');
        return;
    }
    
    const recordIndex = exerciseRecords.findIndex(record => record.id === exerciseId);
    if (recordIndex !== -1) {
        exerciseRecords[recordIndex].element.remove();
        exerciseRecords.splice(recordIndex, 1);
        
        // 重新编号
        updateExerciseNumbers();
    }
}

// 更新行权记录编号
function updateExerciseNumbers() {
    exerciseRecords.forEach((record, index) => {
        const title = record.element.querySelector('h4');
        if (title) {
            title.textContent = `行权记录 ${index + 1}`;
        }
    });
}

// 计算多次行权合并税金
function calculateMultipleExercises() {
    const exchangeRate = parseFloat(document.getElementById('exchangeRate').value);
    const previousTaxPaid = parseFloat(document.getElementById('previousTaxPaid').value) || 0;
    
    if (isNaN(exchangeRate) || exchangeRate <= 0) {
        alert('请输入有效的汇率');
        return;
    }
    
    let totalTaxableIncome = 0;
    let validRecords = 0;
    
    // 计算所有行权记录的应纳税所得额
    exerciseRecords.forEach((record, index) => {
        const inputs = record.inputs;
        const exercisePrice = parseFloat(inputs[0].value);
        const marketPrice = parseFloat(inputs[1].value);
        const shares = parseInt(inputs[2].value);
        
        if (validateInputs(exercisePrice, marketPrice, shares, exchangeRate)) {
            const taxableIncome = (marketPrice - exercisePrice) * shares * exchangeRate;
            totalTaxableIncome += taxableIncome;
            validRecords++;
        } else {
            alert(`第 ${index + 1} 条行权记录输入无效，请检查`);
            return;
        }
    });
    
    if (validRecords === 0) {
        alert('请至少输入一条有效的行权记录');
        return;
    }
    
    // 计算合并后的税金
    const taxBracket = TAX_BRACKETS.find(bracket => 
        totalTaxableIncome >= bracket.min && totalTaxableIncome < bracket.max
    );
    
    let totalTaxAmount;
    if (!taxBracket) {
        const highestBracket = TAX_BRACKETS[TAX_BRACKETS.length - 1];
        totalTaxAmount = totalTaxableIncome * highestBracket.rate - highestBracket.deduction;
    } else {
        totalTaxAmount = totalTaxableIncome * taxBracket.rate - taxBracket.deduction;
    }
    
    totalTaxAmount = Math.max(0, totalTaxAmount);
    const currentTaxDue = Math.max(0, totalTaxAmount - previousTaxPaid);
    
    // 显示结果
    displayMultipleResult({
        totalTaxableIncome,
        totalTaxAmount,
        previousTaxPaid,
        currentTaxDue
    });
}

// 显示多次计算结果
function displayMultipleResult(result) {
    document.getElementById('totalTaxableIncome').textContent = formatCurrency(result.totalTaxableIncome);
    document.getElementById('totalTaxAmount').textContent = formatCurrency(result.totalTaxAmount);
    document.getElementById('paidTaxAmount').textContent = formatCurrency(result.previousTaxPaid);
    document.getElementById('currentTaxDue').textContent = formatCurrency(result.currentTaxDue);
    
    multipleResult.classList.remove('hidden');
    multipleResult.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// 格式化货币
function formatCurrency(amount) {
    return '¥' + amount.toLocaleString('zh-CN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

// 格式化百分比
function formatPercentage(rate) {
    return (rate * 100).toFixed(1) + '%';
}

// 示例数据填充功能
function fillExampleData() {
    // 单次行权示例
    document.getElementById('exercisePrice').value = '200';
    document.getElementById('marketPrice').value = '300';
    document.getElementById('shares').value = '1000';
    document.getElementById('exchangeRate').value = currentExchangeRate.toFixed(4);
    
    // 多次行权示例
    if (exerciseRecords.length >= 2) {
        exerciseRecords[0].inputs[0].value = '200';
        exerciseRecords[0].inputs[1].value = '300';
        exerciseRecords[0].inputs[2].value = '1000';
        
        exerciseRecords[1].inputs[0].value = '250';
        exerciseRecords[1].inputs[1].value = '350';
        exerciseRecords[1].inputs[2].value = '500';
    }
}

// 添加示例数据按钮（可选）
function addExampleButton() {
    const exampleBtn = document.createElement('button');
    exampleBtn.type = 'button';
    exampleBtn.className = 'btn btn-secondary';
    exampleBtn.textContent = '填充示例数据';
    exampleBtn.onclick = fillExampleData;
    
    const firstSection = document.querySelector('.calculator-section');
    firstSection.appendChild(exampleBtn);
}

// 导出计算结果功能
function exportResults() {
    const results = {
        singleExercise: {
            taxableIncome: document.getElementById('taxableIncome').textContent,
            taxRate: document.getElementById('taxRate').textContent,
            quickDeduction: document.getElementById('quickDeduction').textContent,
            totalTax: document.getElementById('totalTax').textContent
        },
        multipleExercise: {
            totalTaxableIncome: document.getElementById('totalTaxableIncome').textContent,
            totalTaxAmount: document.getElementById('totalTaxAmount').textContent,
            previousTaxPaid: document.getElementById('paidTaxAmount').textContent,
            currentTaxDue: document.getElementById('currentTaxDue').textContent
        },
        timestamp: new Date().toLocaleString('zh-CN')
    };
    
    const dataStr = JSON.stringify(results, null, 2);
    const dataBlob = new Blob([dataStr], {type: 'application/json'});
    
    const link = document.createElement('a');
    link.href = URL.createObjectURL(dataBlob);
    link.download = `股票期权计税结果_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
}

// 添加导出按钮（可选）
function addExportButton() {
    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'btn btn-secondary';
    exportBtn.textContent = '导出计算结果';
    exportBtn.onclick = exportResults;
    
    const container = document.querySelector('.container');
    container.appendChild(exportBtn);
}

// 键盘快捷键支持
document.addEventListener('keydown', function(event) {
    // Ctrl+Enter 快速计算
    if (event.ctrlKey && event.key === 'Enter') {
        if (singleExerciseForm.checkValidity()) {
            handleSingleExercise(new Event('submit'));
        }
    }
    
    // Escape 键清除结果
    if (event.key === 'Escape') {
        singleResult.classList.add('hidden');
        multipleResult.classList.add('hidden');
    }
});

// 输入验证和实时反馈
function addInputValidation() {
    const inputs = document.querySelectorAll('input[type="number"]');
    inputs.forEach(input => {
        input.addEventListener('input', function() {
            if (this.value && parseFloat(this.value) < 0) {
                this.style.borderColor = '#e74c3c';
                this.title = '请输入正数';
            } else {
                this.style.borderColor = '#e1e8ed';
                this.title = '';
            }
        });
    });
}

// 初始化输入验证
document.addEventListener('DOMContentLoaded', function() {
    addInputValidation();
});

// 汇率相关功能
async function loadExchangeRate() {
    try {
        // 显示加载状态
        showExchangeRateLoading();

        // 检查缓存是否有效
        const now = Date.now();
        if (exchangeRateCache.timestamp && (now - exchangeRateCache.timestamp) < exchangeRateCache.cacheDuration) {
            currentExchangeRate = exchangeRateCache.rate;
            updateExchangeRateDisplay();
            return;
        }

        // 尝试多个汇率API（使用免费服务）
        const apis = [
            'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json',
            'https://api.frankfurter.app/latest?from=USD&to=CNY',
            'https://open.er-api.com/v6/latest/USD'
        ];

        let rate = null;
        let lastError = null;
        for (const api of apis) {
            try {
                console.log(`尝试获取汇率: ${api}`);
                rate = await fetchExchangeRate(api);
                if (rate && typeof rate === 'number' && rate > 0) {
                    console.log(`成功获取汇率: ${rate}`);
                    break;
                } else {
                    console.log(`API ${api} 返回无效汇率: ${rate}`);
                }
            } catch (error) {
                console.log(`API ${api} 失败: ${error.message}, 尝试下一个...`);
                lastError = error;
                continue;
            }
        }

        if (rate) {
            currentExchangeRate = rate;
            exchangeRateCache.rate = rate;
            exchangeRateCache.timestamp = now;
            updateExchangeRateDisplay();
            showExchangeRateStatus('success', `汇率已更新: 1 USD = ${rate.toFixed(4)} CNY`);
        } else {
            throw new Error('所有汇率API都无法访问');
        }
    } catch (error) {
        console.error('获取汇率失败:', error);
        showExchangeRateStatus('error', '无法获取实时汇率，使用默认值');
        updateExchangeRateDisplay();
    }
}

async function fetchExchangeRate(apiUrl) {
    const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
            'Accept': 'application/json',
            'User-Agent': 'Mozilla/5.0 (compatible; TaxCalculator/1.0)'
        },
        mode: 'cors',
        // 添加超时处理
        signal: AbortSignal.timeout(10000)
    });
    
    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();

    // 根据不同API的响应格式解析汇率
    if (data.usd && data.usd.cny) {
        // https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json
        return data.usd.cny;
    } else if (data.rates && data.rates.CNY && data.amount === 1.0) {
        // https://api.frankfurter.app/latest?from=USD&to=CNY
        return data.rates.CNY;
    } else if (data.rates && data.rates.CNY) {
        // https://open.er-api.com/v6/latest/USD 或 https://api.exchangerate-api.com/v4/latest/USD
        return data.rates.CNY;
    } else if (data.quotes && data.quotes.USDCNY) {
        return data.quotes.USDCNY;
    } else if (data.CNY) {
        return data.CNY;
    } else if (data.result && data.result.CNY) {
        return data.result.CNY;
    }
    
    return null;
}

function updateExchangeRateDisplay() {
    const exchangeRateInput = document.getElementById('exchangeRate');
    if (exchangeRateInput) {
        exchangeRateInput.value = currentExchangeRate.toFixed(4);
    }

    // 更新汇率显示区域
    const rateDisplay = document.getElementById('currentRateDisplay');
    if (rateDisplay) {
        rateDisplay.textContent = `1 USD = ${currentExchangeRate.toFixed(4)} CNY`;
        rateDisplay.classList.remove('loading');
    }
}

function showExchangeRateLoading() {
    const rateDisplay = document.getElementById('currentRateDisplay');
    if (rateDisplay) {
        rateDisplay.textContent = '获取实时汇率中...';
        rateDisplay.classList.add('loading');
    }
}

function showExchangeRateStatus(type, message) {
    const statusElement = document.getElementById('exchangeRateStatus');
    if (statusElement) {
        statusElement.textContent = message;
        statusElement.className = `text-sm p-3 rounded-lg border ${type === 'success' ? 'bg-green-50 text-green-700 border-green-200' : type === 'error' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-yellow-50 text-yellow-700 border-yellow-200'}`;
        statusElement.classList.remove('hidden');
        
        // 3秒后隐藏状态信息
        setTimeout(() => {
            statusElement.classList.add('hidden');
        }, 3000);
    }
}

function setupExchangeRateAutoUpdate() {
    // 每5分钟自动更新汇率
    setInterval(loadExchangeRate, 5 * 60 * 1000);
    
    // 添加手动刷新按钮事件
    const refreshBtn = document.getElementById('refreshExchangeRate');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', async () => {
            console.log('手动刷新汇率按钮被点击');
            exchangeRateCache.timestamp = 0; // 清除缓存
            console.log('缓存已清除');

            try {
                await loadExchangeRate();
                console.log('汇率刷新完成');
            } catch (error) {
                console.error('手动刷新汇率失败:', error);
                showExchangeRateStatus('error', '刷新汇率失败: ' + error.message);
            }
        });
    }
}

// 备用汇率API（使用免费服务）
async function getBackupExchangeRate() {
    try {
        // 使用免费的汇率API
        const response = await fetch('https://api.exchangerate-api.com/v4/latest/USD');
        const data = await response.json();
        
        if (data.rates && data.rates.CNY) {
            return data.rates.CNY;
        }
    } catch (error) {
        console.error('备用汇率API失败:', error);
    }
    
    // 如果所有API都失败，返回默认值
    return 7.2; // 默认USD/CNY汇率
}
