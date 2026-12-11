//go:build android

#include <jni.h>
#include "_cgo_export.h"

#define API(fn) Java_com_avatun_mobile_MmdSshNative_##fn
JNIEXPORT jstring JNICALL API(nativeVersion)(JNIEnv *e, jobject o) {
    return (*e)->NewStringUTF(e, "mmd-ssh/1");
}
JNIEXPORT jstring JNICALL API(nativeDiscover)(JNIEnv *e, jobject o, jint fd, jstring host) {
    char out[51];
    const char *h=(*e)->GetStringUTFChars(e,host,0);
    if(!h) return 0;
    int r=AvaMmdDiscover(fd,(char *)h,out);
    (*e)->ReleaseStringUTFChars(e,host,h);
    return r==0 ? (*e)->NewStringUTF(e,out) : 0;
}
JNIEXPORT jlong JNICALL API(nativeOpen)(JNIEnv *e, jobject o, jint fd, jstring host, jbyteArray user, jbyteArray pass, jstring pin, jstring token) {
    char u[255], p[512];
    const jsize ul=(*e)->GetArrayLength(e,user), pl=(*e)->GetArrayLength(e,pass);
    if(ul<1||ul>sizeof(u)||pl<1||pl>sizeof(p))return -1;
    (*e)->GetByteArrayRegion(e,user,0,ul,(jbyte *)u);
    (*e)->GetByteArrayRegion(e,pass,0,pl,(jbyte *)p);
    const char *h=0,*k=0,*t=0;
    jlong result=-6;
    if((*e)->ExceptionCheck(e)) goto cleanup;
    h=(*e)->GetStringUTFChars(e,host,0);
    if(!h) goto cleanup;
    k=(*e)->GetStringUTFChars(e,pin,0);
    if(!k) goto cleanup;
    t=(*e)->GetStringUTFChars(e,token,0);
    if(t) result=AvaMmdOpen(fd,(char *)h,u,p,ul,pl,(char *)k,(char *)t);
cleanup:
    if(t) (*e)->ReleaseStringUTFChars(e,token,t);
    if(k) (*e)->ReleaseStringUTFChars(e,pin,k);
    if(h) (*e)->ReleaseStringUTFChars(e,host,h);
    volatile char *wipe=p;
    for(jsize i=0;i<pl;i++) wipe[i]=0;
    return result;
}
JNIEXPORT jint JNICALL API(nativePort)(JNIEnv *e,jobject o,jlong id){return AvaMmdPort(id);}
JNIEXPORT jboolean JNICALL API(nativeRunning)(JNIEnv *e,jobject o,jlong id){return AvaMmdRunning(id)?JNI_TRUE:JNI_FALSE;}
JNIEXPORT void JNICALL API(nativeClose)(JNIEnv *e,jobject o,jlong id){AvaMmdClose(id);}
