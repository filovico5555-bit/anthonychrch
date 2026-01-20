// js/config.js - ملف التهيئة الرئيسي

// تهيئة Supabase
const SUPABASE_URL = 'https://znwchdifcwrqznvprxuz.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inpud2NoZGlmY3dycXpudnByeHV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg4MjM2MTUsImV4cCI6MjA4NDM5OTYxNX0.Kh0xTtPeSTqa3kh9sCVLnYCFo6AsFqUehYgPJcUDVlQ';

// تأكد من إنشاء عميل واحد فقط وتجنّب إعادة الإعلان عن متغيرات `const` متعددة
if (!window.__deepseek_supabase_client) {
    window.__deepseek_supabase_client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    window.supabase = window.__deepseek_supabase_client;
}

// دالة اختبار الاتصال
window.testSupabase = async () => {
    try {
        const { data, error } = await supabase
            .from('users')
            .select('count')
            .limit(1);
        
        if (error) {
            console.error('❌ خطأ في الاتصال:', error);
            return { 
                success: false, 
                code: error.code,
                message: error.message 
            };
        }
        
        console.log('✅ الاتصال بنجاح:', data);
        return { success: true, data };
    } catch (error) {
        console.error('❌ خطأ غير متوقع:', error);
        return { success: false, message: error.message };
    }
};

// دالة تسجيل الدخول
window.loginUser = async (email, password) => {
    try {
        console.log('🔐 محاولة تسجيل دخول:', email);
        
        const { data: authData, error: authError } = await supabase
            .auth
            .signInWithPassword({
                email: email,
                password: password
            });

        if (authError) {
            console.error('❌ خطأ في المصادقة:', authError.message);
            return { 
                success: false, 
                message: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' 
            };
        }

        if (!authData.user) {
            return { 
                success: false, 
                message: 'لم يتم العثور على مستخدم' 
            };
        }

        // جلب بيانات المستخدم الإضافية
        const { data: userData, error: userError } = await supabase
            .from('users')
            .select('*')
            .eq('id', authData.user.id)
            .single();

        if (userError) {
            console.error('❌ خطأ في جلب بيانات المستخدم:', userError);
            return { 
                success: false, 
                message: 'حدث خطأ في جلب بيانات المستخدم' 
            };
        }

        if (!userData) {
            return { 
                success: false, 
                message: 'لم يتم العثور على بيانات المستخدم' 
            };
        }

        const user = {
            id: authData.user.id,
            email: authData.user.email,
            name: userData.name,
            phone: userData.phone,
            role: userData.role,
            status: userData.status,
            is_church_member: userData.is_church_member,
            service_id: userData.service_id,
            created_at: userData.created_at
        };

        console.log('✅ تسجيل دخول ناجح:', user.email);
        
        return {
            success: true,
            message: 'تم تسجيل الدخول بنجاح',
            user: user
        };

    } catch (error) {
        console.error('❌ خطأ غير متوقع في تسجيل الدخول:', error);
        return { 
            success: false, 
            message: 'حدث خطأ غير متوقع في تسجيل الدخول' 
        };
    }
};

// دالة إنشاء حساب
window.registerUser = async (userData) => {
    try {
        console.log('📝 محاولة إنشاء حساب:', userData.email);
        
        // التحقق من وجود المستخدم مسبقاً
        const { data: existingUser } = await supabase
            .from('users')
            .select('id')
            .eq('email', userData.email)
            .single();

        if (existingUser) {
            return { 
                success: false, 
                message: 'البريد الإلكتروني مسجل مسبقاً' 
            };
        }

        // إنشاء حساب في المصادقة
        const { data: authData, error: authError } = await supabase.auth.signUp({
            email: userData.email,
            password: userData.password,
            options: {
                data: {
                    name: userData.name,
                    phone: userData.phone
                }
            }
        });

        if (authError) {
            console.error('❌ خطأ في إنشاء الحساب:', authError.message);
            return { 
                success: false, 
                message: 'حدث خطأ في إنشاء الحساب' 
            };
        }

        // حفظ بيانات المستخدم في جدول users
        const { error: dbError } = await supabase
            .from('users')
            .insert([{
                id: authData.user.id,
                email: userData.email,
                name: userData.name,
                phone: userData.phone || null,
                role: 'user',
                status: 'pending',
                is_church_member: userData.is_church_member || false,
                created_at: new Date().toISOString()
            }]);

        if (dbError) {
            console.error('❌ خطأ في حفظ بيانات المستخدم:', dbError);
            return { 
                success: false, 
                message: 'حدث خطأ في حفظ بيانات المستخدم' 
            };
        }

        console.log('✅ حساب مبدئي أنشئ بنجاح:', userData.email);
        
        return {
            success: true,
            message: 'تم إنشاء الحساب بنجاح. يرجى انتظار موافقة الأدمن للتفعيل.'
        };

    } catch (error) {
        console.error('❌ خطأ غير متوقع في إنشاء الحساب:', error);
        return { 
            success: false, 
            message: 'حدث خطأ غير متوقع في إنشاء الحساب' 
        };
    }
};

// دالة التحقق من حالة تسجيل الدخول
window.checkLoginStatus = () => {
    const userStr = localStorage.getItem('user');
    const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
    
    if (isLoggedIn && userStr) {
        try {
            const user = JSON.parse(userStr);
            return {
                isLoggedIn: true,
                user: user
            };
        } catch (error) {
            console.error('❌ خطأ في تحليل بيانات المستخدم:', error);
            return { isLoggedIn: false, user: null };
        }
    }
    
    return { isLoggedIn: false, user: null };
};

// دالة تسجيل الخروج الآمنة
window.safeLogout = async () => {
    try {
        // تسجيل الخروج من Supabase Auth
        const { error } = await supabase.auth.signOut();
        if (error) {
            console.error('❌ خطأ في تسجيل الخروج:', error);
        }
    } catch (error) {
        console.error('❌ خطأ في تسجيل الخروج:', error);
    }
    
    // مسح البيانات المحلية
    localStorage.removeItem('user');
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('selectedService');
    
    console.log('✅ تم تسجيل الخروج بنجاح');
};

// دالة تحديث رابط التنقل
window.updateNavigation = () => {
    const authStatus = window.checkLoginStatus();
    const authContainer = document.getElementById('auth-link-container');
    
    if (!authContainer) return;
    
    let html = '';
    
    if (authStatus.isLoggedIn && authStatus.user) {
        if (authStatus.user.role === 'admin') {
            html = `
                <li>
                    <a href="admin/dashboard.html" class="nav-link admin-btn">
                        👑 لوحة التحكم
                    </a>
                </li>
                <li>
                    <a href="pages/logout.html" class="nav-link logout-btn">
                        تسجيل الخروج
                    </a>
                </li>
            `;
        } else {
            html = `
                <li>
                    <a href="pages/user-dashboard.html" class="nav-link user-btn">
                        حسابي
                    </a>
                </li>
                <li>
                    <a href="pages/logout.html" class="nav-link logout-btn">
                        تسجيل الخروج
                    </a>
                </li>
            `;
        }
    } else {
        html = `
            <li>
                <a href="pages/login.html" class="nav-link auth-btn">
                    تسجيل الدخول
                </a>
            </li>
        `;
    }
    
    authContainer.innerHTML = html;
};

// تهيئة التنقل عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', () => {
    if (typeof window.updateNavigation === 'function') {
        window.updateNavigation();
    }
});

// فحص صلاحية الجلسة بانتظام
setInterval(async () => {
    const authStatus = window.checkLoginStatus();
    
    if (authStatus.isLoggedIn && authStatus.user) {
        try {
            // التحقق من حالة المستخدم في قاعدة البيانات
            const { data, error } = await supabase
                .from('users')
                .select('status')
                .eq('id', authStatus.user.id)
                .single();
            
            if (error || !data || data.status !== 'active') {
                // تسجيل خروج تلقائي إذا لم يعد المستخدم نشطاً
                await window.safeLogout();
                window.location.href = 'index.html';
            }
        } catch (error) {
            console.error('❌ خطأ في فحص صلاحية الجلسة:', error);
        }
    }
}, 60000); // كل دقيقة

// التعامل مع تسجيل الخروج من علامات تبويب أخرى
window.addEventListener('storage', (event) => {
    if (event.key === 'user' && !event.newValue) {
        alert('تم تسجيل خروجك من جهاز آخر');
        window.location.href = 'index.html';
    }
});