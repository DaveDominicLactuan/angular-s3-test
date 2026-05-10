import { Component, signal, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { S3 } from './s3';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms'; // NEW IMPORT FOR INPUT BINDING

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App implements OnInit { // IMPLEMENT OnInit
  selectedFile: File | null = null;
  uploadedFileUrl: string | null = null;
  isUploading = false;

  galleryImages: {key: string, url: string}[] = [];
  fullScreenImageUrl: string | null = null;
  fullScreenImageKey: string | null = null; // Track the key!
  isLoadingGallery = false;

  // NEW PROPERTIES FOR COPY MODAL
  showCopyDialog = false;
  newFileName = '';
  isCopying = false;

  // NEW PROPERTIES FOR SPECIFIC SEARCH
  searchKey: string = '';
  isSearching: boolean = false;
  fetchedImageData: any = null; // Holds the url and details from S3

  currentImageMetadata: any = null;

  showDeleteConfirm: boolean = false;
  isDeleting: boolean = false;
  // Add this array to your component state variables
customGallery: Array<{key: string, url: string}> = [];



  constructor(private s3: S3) {}

  ngOnInit() {
    this.loadGallery();
  }

  async loadGallery() {
    this.isLoadingGallery = true;
    try {
      this.galleryImages = await this.s3.listImages();
    } catch (error) {
      console.error('UI: Could not load gallery');
    } finally {
      this.isLoadingGallery = false;
    }
  }

  onFileSelected(event: any) {
    const fileList: FileList = event.target.files;
    
    if (fileList && fileList.length > 0) {
      // THE FIX IS HERE: Add to grab the first File out of the FileList
      this.selectedFile = fileList[0]; 
    }
  }

  // NEW METHOD: Updates the userID portion of the filename string
  changeUserID(imageKey: string, targetID: string): string | any {
    if (!this.newFileName) {
         return ;
    }
      

    // const targetID = "dLLC2DclcseJ6clZ08wwLfVQATP2";
    
    // REGEX EXPLANATION:
    // (userID:): Look for this exact start
    // .*?: Match everything (non-greedily)
    // (?=sessionId:): Look ahead to find where sessionId begins
    const regex = /(userID:).*?(?=sessionId:)/;

    if (regex.test(this.newFileName)) {
      this.newFileName = this.newFileName.replace(regex, `$1${targetID}`);
      console.log('✅ UI: UserID updated in filename');
      const updatedName = imageKey + '_' + targetID; // Example logic

      return updatedName;
    } else {
      console.warn('⚠️ UI: Could not find userID/sessionId pattern in filename');
    }
  }

  // NEW METHOD: Get specific S3 metadata for the selected image
  extractImageData() {
    if (!this.fullScreenImageKey) {
      console.warn('⚠️ UI: No image currently selected.');
      return;
    }

    // Build the clean URL without AWS Pre-signed query parameters
    const bucketBaseUrl = 'https://my-angular-test-bucket-12345.s3.ap-southeast-2.amazonaws.com/';
    const cleanUrl = `${bucketBaseUrl}${this.fullScreenImageKey}`;

    // Map the values to your requested structure
    const extractedData = {
      originalS3Key: this.fullScreenImageKey,
      originalS3Url: cleanUrl,
      storagePath: this.fullScreenImageKey,
      storageUrl: cleanUrl
    };

    // Log it to the console so you can inspect it or pass it to Firestore
    console.log('✅ Extracted Image Data:', extractedData);
    
    // Optional: Alert the user to see it working on screen
    // alert(JSON.stringify(extractedData, null, 2));
    
    return extractedData; // Return it in case another function needs it
  }

  async upload() {
    if (!this.selectedFile) return;
    this.isUploading = true;
    try {
      this.uploadedFileUrl = await this.s3.uploadFile(this.selectedFile);
      await this.loadGallery();
    } catch (error) {
      console.error('🚀 UI: Upload failed.');
    } finally {
      this.isUploading = false;
    }
  }

  // MODAL CONTROLS - Now accepts the key as well
  // openImage(url: string, key: string) {
  //   this.fullScreenImageUrl = url;
  //   this.fullScreenImageKey = key;
  // }

  // closeImage() {
  //   this.fullScreenImageUrl = null;
  //   this.fullScreenImageKey = null;
  //   this.showCopyDialog = false; // Reset the dialog state
  // }

  /**
   * Opens the image in full screen and generates its metadata.
   */
  openImage(imageKey: string, imageUrl: string) {
  // Reset any previous states first
  this.showCopyDialog = false;
  
  // Set the key first - this is the "Switch" for the *ngIf in your HTML
  this.fullScreenImageKey = imageKey;
  this.fullScreenImageUrl = imageUrl;
  
  // Initialize the input field for the copy dialog
  this.newFileName = imageKey; 

  // Generate the metadata for the display panels
  const bucketBaseUrl = 'https://my-angular-test-bucket-12345.s3.ap-southeast-2.amazonaws.com/';
  
  this.currentImageMetadata = {
    originalS3Key: imageKey,
    originalS3Url: `${bucketBaseUrl}${imageKey}`,
    storagePath: imageKey, 
    storageUrl: `${bucketBaseUrl}${imageKey}`
  };

  console.log('✅ UI: Modal opened for:', imageKey);
}
  // Ensure you clear this when closing the image
  closeImage() {
    this.fullScreenImageKey = null;
    this.fullScreenImageUrl = null;
    this.currentImageMetadata = null; // Clear the metadata
    this.showCopyDialog = false;
  }

  // COPY CONTROLS
  openCopyDialog() {
    this.showCopyDialog = true;
    this.newFileName = this.fullScreenImageKey || ''; // Pre-fill with original name
  }

  // NEW METHOD: Specifically for the button click
onApplyNewID() {
  const targetID = "dLLC2DclcseJ6clZ08wwLfVQATP2";
  
  // We call your existing logic and update the variable here
  if (this.fullScreenImageKey) {
    this.newFileName = this.changeUserID(this.fullScreenImageKey, targetID);
    console.log('✅ UI: newFileName updated to:', this.newFileName);
  }
}

  generateFileName() {
    if (!this.fullScreenImageKey) return;
    
    // Split extension from filename (e.g., "myimage.png" -> "myimage" and "png")
    const parts = this.fullScreenImageKey.split('.');
    const ext = parts.length > 1 ? `.${parts.pop()}` : '';
    const name = parts.join('.');
    
    // Generate a random string or timestamp
    const randomSuffix = Math.floor(Math.random() * 10000);
    this.newFileName = `${name}_copy_${randomSuffix}${ext}`;
  }

  async storeCopy() {
    if (!this.fullScreenImageKey || !this.newFileName) return;
    
    // Double-check they actually changed the name
    if (this.fullScreenImageKey === this.newFileName) return;

    this.isCopying = true;
    try {
      await this.s3.copyFile(this.fullScreenImageKey, this.newFileName);
      
      // Close the modal and refresh the background gallery
      this.closeImage();
      await this.loadGallery();
    } catch (error) {
      console.error('UI: Failed to store copy', error);
    } finally {
      this.isCopying = false;
    }
  }

  async searchImage() {
    const key = this.searchKey.trim();
    if (!key) return;

    this.isSearching = true;
    try {
      this.fetchedImageData = await this.s3.fetchSpecificImage(key);
      console.log('✅ UI: Fetched image metadata:', this.fetchedImageData.details);
    } catch (error) {
      alert("Image not found. Please check the Key and try again.");
    } finally {
      this.isSearching = false;
    }
  }

  closeSearchModal() {
    this.fetchedImageData = null;
    // Optional: clear the search bar after closing
    // this.searchKey = ''; 
  }

  async executeDelete() {
    if (!this.fullScreenImageKey) return;

    console.log(`🗑️ UI [START]: Initiating delete sequence for: ${this.fullScreenImageKey}`);
    this.isDeleting = true;

    try {
      console.log(`⏳ UI: Awaiting response from S3 service...`);
      const result = await this.s3.deleteFile(this.fullScreenImageKey);

      if (result && result.success) {
        console.log(`✅ UI [SUCCESS]: File deleted from S3.`);
        
        this.showDeleteConfirm = false;
        this.closeImage();
        
        console.log(`🔄 UI: Refreshing gallery to remove deleted item...`);
        await this.loadGallery();
      } else {
        console.warn(`⚠️ UI [WARNING]: S3 service returned failure. File may not be deleted.`);
      }
    } catch (error) {
      console.error(`❌ UI [ERROR]: Exception caught during component delete execution!`, error);
    } finally {
      this.isDeleting = false;
      console.log(`🛑 UI [END]: Delete sequence complete.`);
    }
  }

 // Add this method to your component class
addToGallery() {
  // 1. Validation: Ensure an image is actually active
  if (!this.fullScreenImageKey || !this.fullScreenImageUrl) {
    console.warn("⚠️ UI: No active image found to add to gallery.");
    return;
  }

  // 2. Prevent Duplicates: Check if the key is already in the array
  const alreadyExists = this.customGallery.some(img => img.key === this.fullScreenImageKey);
  
  if (!alreadyExists) {
    // 3. Add to Array
    this.customGallery.push({
      key: this.fullScreenImageKey,
      url: this.fullScreenImageUrl
    });

    // 4. PRINT THE UPDATED ARRAY (Your Request)
    // We log the array itself so you can expand it in the Chrome/Edge console
    console.log("📂 UI: Updated Custom Gallery Array:", this.customGallery);
    
    // Optional: Print the count for quick debugging
    console.log(`📊 Total items in saved gallery: ${this.customGallery.length}`);

  } else {
    console.warn(`⚠️ UI: '${this.fullScreenImageKey}' is already in your saved list.`);
  }
}
// Optional: A method to remove an item from this specific gallery
removeFromGallery(keyToRemove: string, event: Event) {
  event.stopPropagation(); // Prevents clicking the remove button from opening the image
  this.customGallery = this.customGallery.filter(img => img.key !== keyToRemove);
} 

  
}