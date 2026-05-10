import { Injectable } from '@angular/core';
import { S3Client, PutObjectCommand, ListObjectsV2Command, DeleteObjectCommand, GetObjectCommand, CopyObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';import { fromCognitoIdentityPool } from '@aws-sdk/credential-providers';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable({
  providedIn: 'root',
})
export class S3 {
  private bucketName = 'my-angular-test-bucket-12345';
  private region = 'ap-southeast-2';
  private identityPoolId = 'ap-southeast-2:e70f96d9-6860-4f80-9bf8-082d2661b665';

  private s3Client: S3Client;

  constructor() {
    this.s3Client = new S3Client({
      region: this.region,
      credentials: fromCognitoIdentityPool({
        clientConfig: { region: this.region },
        identityPoolId: this.identityPoolId,
      }),
    });
  }

  private readAsArrayBuffer(file: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(file);
    });
  }

  async uploadFile(file: File): Promise<string> {
    const fileName = file.name || `upload-${Date.now()}`;
    try {
      const fileBuffer = await this.readAsArrayBuffer(file);
      const params = {
        Bucket: this.bucketName,
        Key: fileName,
        Body: fileBuffer,
        ContentType: file.type
      };

      const command = new PutObjectCommand(params);
      await this.s3Client.send(command);
      
      const finalUrl = `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${fileName}`;
      console.log('✅ AWS S3: Upload Successful!');
      return finalUrl;
    } catch (error: any) {
      console.error('❌ AWS S3: Upload Failed', error);
      throw error;
    }
  }

  async listImages(): Promise<{key: string, url: string}[]> {
    try {
      const listCommand = new ListObjectsV2Command({ Bucket: this.bucketName });
      const response = await this.s3Client.send(listCommand);

      if (!response.Contents) return [];

      const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
      const imageKeys = response.Contents
        .map(item => item.Key as string)
        .filter(key => key && imageExtensions.some(ext => key.toLowerCase().endsWith(ext)));

      const imagesWithUrls = await Promise.all(
        imageKeys.map(async (key) => {
          const getCommand = new GetObjectCommand({ Bucket: this.bucketName, Key: key });
          const url = await getSignedUrl(this.s3Client, getCommand, { expiresIn: 3600 });
          return { key, url };
        })
      );

      return imagesWithUrls;
    } catch (error) {
      console.error('❌ AWS S3: Failed to list images', error);
      throw error;
    }
  }

  // NEW METHOD: Tells S3 to duplicate a file directly inside the cloud
  async copyFile(sourceKey: string, newKey: string): Promise<void> {
    try {
      const command = new CopyObjectCommand({
        Bucket: this.bucketName,
        // S3 requires the copy source to include the bucket name and be URL encoded
        CopySource: encodeURI(`${this.bucketName}/${sourceKey}`),
        Key: newKey,
      });

      await this.s3Client.send(command);
      console.log(`✅ AWS S3: Successfully copied to ${newKey}`);
    } catch (error) {
      console.error('❌ AWS S3: Copy Failed', error);
      throw error;
    }
  }

  /**
   * Fetches metadata and a secure URL for a specific S3 Key
   */
  async fetchSpecificImage(key: string) {
    try {
      // 1. Get the Metadata (Size, Content Type, Dates)
      const headCommand = new HeadObjectCommand({ Bucket: this.bucketName, Key: key });
      const metadata = await this.s3Client.send(headCommand);

      // 2. Get the Secure Display URL
      const getCommand = new GetObjectCommand({ Bucket: this.bucketName, Key: key });
      const url = await getSignedUrl(this.s3Client, getCommand, { expiresIn: 3600 });

      // Print success to console as requested!
      console.log(`✅ Success! Found image: ${key}`);

      return {
        url: url,
        details: {
          key: key,
          contentType: metadata.ContentType,
          sizeBytes: metadata.ContentLength,
          lastModified: metadata.LastModified
        }
      };
    } catch (error) {
      console.error(`❌ Could not find image with key: ${key}`, error);
      throw error;
    }
  }

  // Add this function inside your S3 Service class
async deleteFile(key: string): Promise<{ success: boolean }> {
  console.log(`🌐 S3 Service [START]: Preparing to delete key: ${key}`);
  
  try {
    const command = new DeleteObjectCommand({
      Bucket: 'my-angular-test-bucket-12345', // Use your dynamic bucket variable if you have one
      Key: key
    });

    console.log(`🌐 S3 Service: Sending DeleteObjectCommand to AWS...`);
    await this.s3Client.send(command);
    
    // AWS S3 DeleteObject usually returns a 204 No Content on success
    console.log(`🌐 S3 Service [SUCCESS]: AWS confirmed deletion of ${key}`);
    return { success: true };

  } catch (error) {
    console.error(`🌐 S3 Service [ERROR]: AWS rejected deletion of ${key}`, error);
    return { success: false };
  }
}


}