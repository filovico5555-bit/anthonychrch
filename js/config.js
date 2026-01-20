// js/config.js - النسخة المصححة

// تهيئة Supabase
const SUPABASE_URL = 'https://jkyorxvzxdptjvkmbjnj.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpreW9yeHZ6eGRwdGp2a21iam5qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg4OTI2NzgsImV4cCI6MjA4NDQ2ODY3OH0.BIcQoeSsxOVt3Vr_53-yvHwmLX9-p0IenbfZpfB9aBU';

// تأكد من إنشاء عميل واحد فقط وتجنّب إعادة الإعلان عن متغيرات `const` متعددة
if (!window.__deepseek_supabase_client) {
    window.__deepseek_supabase_client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    // ضع العميل في نافذة عالمية باسم واحد يمكن للواجهة استخدامه (بما يتوافق مع الشيفرة الحالية)
    window.supabase = window.__deepseek_supabase_client;
}

// دالة اختبار الاتصال
window.testSupabase = async () => {
    try {
        const { data, error } = await supabase
            .from('services')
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
        
        console.log('✅ الاتصال بنجاح');
        return { success: true, data };
    } catch (error) {
        console.error('❌ خطأ غير متوقع:', error);
        return { success: false, message: error.message };
    }
};

// دالة تسجيل الدخول المصححة
window.loginUser = async (email, password) => {
    try {
        console.log('🔐 تسجيل دخول:', email);
        
        // 1. تسجيل الدخول باستخدام Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (authError) {
            console.error('❌ خطأ في المصادقة:', authError.message);
            
            // رسائل خطأ مخصصة
            let errorMessage = '';
            switch (authError.message) {
                case 'Invalid login credentials':
                    errorMessage = 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
                    break;
                case 'Email not confirmed':
                    errorMessage = 'يرجى تأكيد بريدك الإلكتروني أولاً';
                    break;
                case 'User already registered':
                    errorMessage = 'هذا المستخدم مسجل بالفعل';
                    break;
                default:
                    errorMessage = 'حدث خطأ في تسجيل الدخول';
            }
            
            return { 
                success: false, 
                message: errorMessage 
            };
        }

        if (!authData.user) {
            return { 
                success: false, 
                message: 'لم يتم العثور على مستخدم' 
            };
        }

        // 2. التحقق من وجود المستخدم في جدول users
        const { data: userData, error: userError } = await supabase
            .from('users')
            .select('*')
            .eq('id', authData.user.id)
            .single();

        let userProfile;
        
        if (userError || !userData) {
            // إذا لم يكن المستخدم موجوداً في جدول users، ننشئ له ملفاً
            console.log('⚠️ إنشاء ملف مستخدم جديد');
            
            const { data: newUser, error: createError } = await supabase
                .from('users')
                .insert([{
                    id: authData.user.id,
                    email: authData.user.email,
                    name: authData.user.email.split('@')[0], // اسم افتراضي
                    role: 'user',
                    status: 'active',
                    is_church_member: false,
                    created_at: new Date().toISOString()
                }])
                .select()
                .single();
            
            if (createError) {
                console.error('❌ خطأ في إنشاء ملف المستخدم:', createError);
                return { 
                    success: false, 
                    message: 'حدث خطأ في إنشاء ملف المستخدم' 
                };
            }
            
            userProfile = newUser;
        } else {
            userProfile = userData;
        }

        // 3. تحديث last_login
        await supabase
            .from('users')
            .update({ last_login: new Date().toISOString() })
            .eq('id', authData.user.id);

        // 4. إعداد بيانات المستخدم للعودة
        const user = {
            id: authData.user.id,
            email: authData.user.email,
            name: userProfile.name || authData.user.email.split('@')[0],
            phone: userProfile.phone || null,
            role: userProfile.role || 'user',
            status: userProfile.status || 'active',
            is_church_member: userProfile.is_church_member || false,
            service_id: userProfile.service_id || null,
            created_at: userProfile.created_at || new Date().toISOString()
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

// دالة إنشاء حساب مصححة
window.registerUser = async (userData) => {
    try {
        console.log('📝 إنشاء حساب:', userData.email);
        
        // 1. إنشاء حساب في Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.signUp({
            email: userData.email,
            password: userData.password,
            options: {
                data: {
                    name: userData.name,
                    phone: userData.phone
                },
                emailRedirectTo: window.location.origin + '/pages/login.html'
            }
        });

        if (authError) {
            console.error('❌ خطأ في إنشاء الحساب:', authError.message);
            
            let errorMessage = '';
            switch (authError.message) {
                case 'User already registered':
                    errorMessage = 'البريد الإلكتروني مسجل مسبقاً';
                    break;
                case 'Password should be at least 6 characters':
                    errorMessage = 'كلمة المرور يجب أن تكون 6 أحرف على الأقل';
                    break;
                case 'Signup requires a valid password':
                    errorMessage = 'كلمة المرور غير صالحة';
                    break;
                default:
                    errorMessage = 'حدث خطأ في إنشاء الحساب: ' + authError.message;
            }
            
            return { 
                success: false, 
                message: errorMessage 
            };
        }

        if (!authData.user) {
            return { 
                success: false, 
                message: 'لم يتم إنشاء المستخدم' 
            };
        }

        // 2. إنشاء ملف المستخدم في جدول users
        const { error: dbError } = await supabase
            .from('users')
            .insert([{
                id: authData.user.id,
                email: userData.email,
                name: userData.name,
                phone: userData.phone || null,
                role: 'user',
                status: 'pending', // الحساب يحتاج موافقة الأدمن
                is_church_member: userData.is_church_member || false,
                created_at: new Date().toISOString()
            }]);

        if (dbError) {
            console.error('❌ خطأ في حفظ بيانات المستخدم:', dbError);
            
            // محاولة حذف حساب Auth إذا فشل إنشاء المستخدم
            try {
                await supabase.auth.admin.deleteUser(authData.user.id);
            } catch (deleteError) {
                console.error('❌ خطأ في حذف حساب Auth:', deleteError);
            }
            
            return { 
                success: false, 
                message: 'حدث خطأ في حفظ بيانات المستخدم' 
            };
        }

        console.log('✅ حساب مبدئي أنشئ بنجاح:', userData.email);
        
        // 3. إرسال إشعار للأدمن (إذا كان هناك أدمن)
        try {
            const { data: admins } = await supabase
                .from('users')
                .select('id')
                .eq('role', 'admin')
                .eq('status', 'active')
                .limit(5);
            
            if (admins && admins.length > 0) {
                // إضافة إشعارات للأدمن
                for (const admin of admins) {
                    await supabase
                        .from('notifications')
                        .insert({
                            user_id: admin.id,
                            title: 'طلب تسجيل جديد',
                            message: `مستخدم جديد: ${userData.name} (${userData.email}) ينتظر الموافقة`,
                            type: 'info',
                            action_url: '/admin/dashboard.html#users-management'
                        });
                }
            }
        } catch (notificationError) {
            console.error('❌ خطأ في إرسال الإشعار:', notificationError);
            // لا نوقف العملية إذا فشل إرسال الإشعار
        }
        
        return {
            success: true,
            message: authData.user.identities && authData.user.identities.length === 0 
                ? 'تم إنشاء الحساب بنجاح. يرجى تفعيل الحساب عبر البريد الإلكتروني.'
                : 'تم إنشاء الحساب بنجاح. يرجى انتظار موافقة الأدمن للتفعيل.'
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

// دالة تسجيل الخروج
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

// دالة إضافة مستخدم أدمن مباشرة (للتجربة)
window.createTestAdmin = async () => {
    try {
        const adminData = {
            email: 'admin@church.com',
            password: 'Admin@123',
            name: 'المشرف العام',
            phone: '+201001234567'
        };
        
        // 1. إنشاء حساب في Auth
        const { data: authData, error: authError } = await supabase.auth.signUp({
            email: adminData.email,
            password: adminData.password,
            options: {
                data: {
                    name: adminData.name,
                    phone: adminData.phone
                },
                emailRedirectTo: window.location.origin + '/pages/login.html'
            }
        });
        
        if (authError) {
            console.error('❌ خطأ في إنشاء حساب Auth:', authError);
            return { success: false, message: authError.message };
        }
        
        // 2. إنشاء المستخدم في جدول users كأدمن
        const { error: dbError } = await supabase
            .from('users')
            .insert([{
                id: authData.user.id,
                email: adminData.email,
                name: adminData.name,
                phone: adminData.phone,
                role: 'super_admin',
                status: 'active',
                is_church_member: true,
                service_id: '66666666-6666-6666-6666-666666666666', // خدمة عائلات
                created_at: new Date().toISOString()
            }]);
        
        if (dbError) {
            console.error('❌ خطأ في إنشاء أدمن:', dbError);
            return { success: false, message: dbError.message };
        }
        
        console.log('✅ تم إنشاء الأدمن بنجاح:', adminData.email);
        return { 
            success: true, 
            message: 'تم إنشاء الأدمن بنجاح. يمكنك تسجيل الدخول الآن.',
            email: adminData.email,
            password: adminData.password
        };
        
    } catch (error) {
        console.error('❌ خطأ غير متوقع:', error);
        return { success: false, message: error.message };
    }
};

// دالة إضافة مستخدم عادي (للتجربة)
window.createTestUser = async () => {
    try {
        const userData = {
            email: 'user1@church.com',
            password: 'User@123',
            name: 'أحمد محمود',
            phone: '+201002345678'
        };
        
        // 1. إنشاء حساب في Auth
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
            console.error('❌ خطأ في إنشاء حساب Auth:', authError);
            return { success: false, message: authError.message };
        }
        
        // 2. إنشاء المستخدم في جدول users
        const { error: dbError } = await supabase
            .from('users')
            .insert([{
                id: authData.user.id,
                email: userData.email,
                name: userData.name,
                phone: userData.phone,
                role: 'user',
                status: 'active',
                is_church_member: true,
                service_id: '33333333-3333-3333-3333-333333333333', // خدمة ثانوي
                created_at: new Date().toISOString()
            }]);
        
        if (dbError) {
            console.error('❌ خطأ في إنشاء المستخدم:', dbError);
            return { success: false, message: dbError.message };
        }
        
        console.log('✅ تم إنشاء المستخدم بنجاح:', userData.email);
        return { 
            success: true, 
            message: 'تم إنشاء المستخدم بنجاح.',
            email: userData.email,
            password: userData.password
        };
        
    } catch (error) {
        console.error('❌ خطأ غير متوقع:', error);
        return { success: false, message: error.message };
    }
};

// جعل الدوال متاحة عالمياً
window.loginUser = loginUser;
window.registerUser = registerUser;
window.checkLoginStatus = checkLoginStatus;
window.safeLogout = safeLogout;
window.createTestAdmin = createTestAdmin;
window.createTestUser = createTestUser;