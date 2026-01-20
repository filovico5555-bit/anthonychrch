// js/main.js - دوال إضافية للموقع

// التحقق من تسجيل الدخول
function checkAuth() {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
    
    if (!isLoggedIn || !user.id) {
        return null;
    }
    
    return user;
}

// تحويل التاريخ العربي
function formatArabicDate(date) {
    const options = {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    };
    return new Date(date).toLocaleDateString('ar-EG', options);
}

// تحميل الصفحات الديناميكية
async function loadPageContent(pageId, containerId) {
    try {
        const container = document.getElementById(containerId);
        if (!container) return;
        
        container.innerHTML = '<div class="loading">جاري التحميل...</div>';
        
        // هنا يمكنك إضافة منطق لتحميل المحتوى من API
        // مثال: const response = await fetch(`/api/${pageId}`);
        // const data = await response.json();
        
        setTimeout(() => {
            container.innerHTML = `
                <div style="text-align: center; padding: 40px;">
                    <h3>🚧 المحتوى قيد التطوير</h3>
                    <p>سيتم إضافة المحتوى قريباً</p>
                </div>
            `;
        }, 1000);
        
    } catch (error) {
        console.error('❌ خطأ في تحميل المحتوى:', error);
    }
}

// التحكم في التنقل السلس
document.addEventListener('DOMContentLoaded', () => {
    // إضافة تأثير التنقل السلس
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;
            
            const targetElement = document.querySelector(targetId);
            if (targetElement) {
                targetElement.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
    
    // تحديث سنة الفوتر
    const currentYear = new Date().getFullYear();
    const yearElements = document.querySelectorAll('.current-year');
    yearElements.forEach(el => {
        el.textContent = currentYear;
    });
});

// إدارة الإشعارات
class NotificationManager {
    constructor() {
        this.container = document.createElement('div');
        this.container.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 10000;
            max-width: 350px;
        `;
        document.body.appendChild(this.container);
    }
    
    show(message, type = 'info', duration = 5000) {
        const notification = document.createElement('div');
        notification.style.cssText = `
            background: ${type === 'success' ? '#d4edda' : 
                         type === 'error' ? '#f8d7da' : 
                         type === 'warning' ? '#fff3cd' : '#d1ecf1'};
            color: ${type === 'success' ? '#155724' : 
                    type === 'error' ? '#721c24' : 
                    type === 'warning' ? '#856404' : '#0c5460'};
            padding: 15px;
            margin-bottom: 10px;
            border-radius: 8px;
            border: 1px solid ${type === 'success' ? '#c3e6cb' : 
                             type === 'error' ? '#f5c6cb' : 
                             type === 'warning' ? '#ffeeba' : '#bee5eb'};
            box-shadow: 0 3px 10px rgba(0,0,0,0.1);
            animation: slideIn 0.3s ease;
        `;
        
        notification.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: start;">
                <div style="flex: 1;">
                    ${message}
                </div>
                <button onclick="this.parentElement.parentElement.remove()" 
                        style="background: none; border: none; color: inherit; cursor: pointer; margin-right: 10px;">
                    ×
                </button>
            </div>
        `;
        
        this.container.appendChild(notification);
        
        // إزالة تلقائية
        if (duration > 0) {
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, duration);
        }
    }
}

// إنشاء مدير الإشعارات
window.notifications = new NotificationManager();

// إضافة أنماط للحركات
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
    }
    
    @keyframes pulse {
        0% { transform: scale(1); }
        50% { transform: scale(1.05); }
        100% { transform: scale(1); }
    }
`;
document.head.appendChild(style);