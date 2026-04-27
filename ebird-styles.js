/**
 * eBird样式和功能扩展
 */

// 扩展eBirdIntegration类的方法
Object.assign(eBirdIntegration.prototype, {
    /**
     * 添加eBird相关样式
     */
    addEBirdStyles() {
        const styles = `
            <style>
                .ebird-controls {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 1rem;
                    margin: 1rem 0;
                    padding: 1rem;
                    background-color: #f8f9fa;
                    border-radius: 8px;
                }
                
                .control-group {
                    display: flex;
                    flex-direction: column;
                    min-width: 150px;
                }
                
                .control-group label {
                    font-weight: bold;
                    margin-bottom: 0.5rem;
                    color: #333;
                }
                
                .ebird-select {
                    padding: 0.5rem;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    background-color: white;
                }
                
                .ebird-btn {
                    background: #2e7d32;
                    color: white;
                    border: none;
                    padding: 0.75rem 1.5rem;
                    border-radius: 4px;
                    cursor: pointer;
                    font-weight: bold;
                    transition: background-color 0.3s;
                }
                
                .ebird-btn:hover {
                    background: #1b5e20;
                }
                
                .ebird-btn.secondary {
                    background: #666;
                }
                
                .ebird-btn.secondary:hover {
                    background: #555;
                }
                
                .loading-indicator {
                    text-align: center;
                    padding: 2rem;
                }
                
                .spinner {
                    border: 4px solid #f3f3f3;
                    border-top: 4px solid #2e7d32;
                    border-radius: 50%;
                    width: 40px;
                    height: 40px;
                    animation: spin 1s linear infinite;
                    margin: 0 auto 1rem;
                }
                
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
                
                .results-summary {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
                    gap: 1rem;
                    margin: 1rem 0;
                }
                
                .summary-card {
                    background: #e8f5e9;
                    padding: 1rem;
                    border-radius: 8px;
                    text-align: center;
                }
                
                .summary-card h3 {
                    margin: 0 0 0.5rem 0;
                    color: #2e7d32;
                }
                
                .summary-number {
                    font-size: 2rem;
                    font-weight: bold;
                    color: #1b5e20;
                }
                
                .results-tabs {
                    display: flex;
                    border-bottom: 1px solid #ddd;
                    margin: 1rem 0;
                }
                
                .results-tabs .tab-btn {
                    padding: 0.75rem 1.5rem;
                    background: none;
                    border: none;
                    cursor: pointer;
                    border-bottom: 2px solid transparent;
                    transition: all 0.3s;
                }
                
                .results-tabs .tab-btn.active {
                    color: #2e7d32;
                    border-bottom-color: #2e7d32;
                }
                
                .tab-content {
                    display: none;
                }
                
                .tab-content.active {
                    display: block;
                }
                
                .ebird-table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 1rem;
                }
                
                .ebird-table th,
                .ebird-table td {
                    padding: 0.75rem;
                    text-align: left;
                    border-bottom: 1px solid #ddd;
                }
                
                .ebird-table th {
                    background-color: #2e7d32;
                    color: white;
                    font-weight: bold;
                }
                
                .ebird-table tr:nth-child(even) {
                    background-color: #f2f2f2;
                }
                
                .species-table-container,
                .location-table-container {
                    max-height: 400px;
                    overflow-y: auto;
                    border-radius: 8px;
                    box-shadow: 0 2px 5px rgba(0,0,0,0.1);
                }
                
                .trend-chart {
                    min-height: 300px;
                    padding: 2rem;
                    background: #f8f9fa;
                    border-radius: 8px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                
                .trend-table {
                    width: 100%;
                }
                
                .trend-table h4 {
                    text-align: center;
                    color: #2e7d32;
                    margin-bottom: 1rem;
                }
            </style>
        `;
        
        document.head.insertAdjacentHTML('beforeend', styles);
    },

    /**
     * 绑定事件监听器
     */
    bindEvents() {
        // 添加绿地按钮事件（原类功能）
        document.getElementById('add-location').addEventListener('click', () => {
            const locationName = document.getElementById('location-input').value.trim();
            if (!locationName) {
                alert('请输入绿地名称');
                return;
            }

            // 添加到绿地列表
            this.greenSpaces[locationName] = {
                lat: null,
                lng: null,
                regionCode: 'CN-11' // 默认北京地区代码
            };

            alert(`绿地"${locationName}"已添加，请在地图上点击选择位置`);

            // 启用地图点击选择位置
            this.enableLocationSelection(locationName);
        });

        // 获取数据按钮事件
        document.getElementById('fetch-ebird-data').addEventListener('click', () => {
            this.fetchEBirdData();
        });

        // 清除缓存按钮（同时清除localStorage和API缓存）
        document.getElementById('clear-cache').addEventListener('click', () => {
            // 清除localStorage（原类功能）
            localStorage.removeItem('ebirdData');
            // 清除API缓存（扩展功能）
            this.ebirdAPI.clearCache();
            alert('缓存已清除');
        });

        // 标签页切换
        document.querySelectorAll('.results-tabs .tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.switchTab(btn.dataset.tab);
            });
        });
    },

    /**
     * 切换标签页
     * @param {string} tabId - 标签页ID
     */
    switchTab(tabId) {
        // 移除所有标签页的激活状态
        document.querySelectorAll('.results-tabs .tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        
        // 激活选中的标签页
        document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');
        document.getElementById(tabId).classList.add('active');
    }
});